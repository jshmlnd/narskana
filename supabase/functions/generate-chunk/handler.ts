import type { CardInsert, Deps } from '../_shared/types.ts';
import { json, readJson } from '../_shared/http.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';
import { parseGeneratedChunk, SchemaError } from '../_shared/schema.ts';
import { GENERATE_SYSTEM, buildChunkPrompt } from '../_shared/prompts.ts';

export const MAX_CHUNK_CHARS = 16_000;
export const CARRY_KEY = 'carry';

/** "Situation …" paragraphs exactly as they appear in the document text. */
export function sourceSituations(text: string): string[] {
  const out: string[] = [];
  let current: string[] | null = null;
  const close = () => { if (current) out.push(current.join('\n').trim()); current = null; };
  for (const line of text.split('\n')) {
    if (/^\s*Situation\b/i.test(line)) {
      close();
      current = [line];
    } else if (current && /^\s*\d{1,3}\.\s/.test(line)) {
      close();
    } else if (current) {
      current.push(line);
    }
  }
  close();
  return out;
}

// The model may retype a situation (fix hyphens, wraps); match it to the document's copy by its opening words.
const signature = (t: string) => t.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const userId = await deps.userId(req);
  if (!userId) return json(401, { error: 'unauthorized' });
  const body = await readJson(req);
  const generationId = body?.generationId;
  const chunkIndex = body?.chunkIndex;
  const text = body?.text;
  const carry = body?.carry ?? null;
  if (typeof generationId !== 'string' || typeof text !== 'string' || !Number.isInteger(chunkIndex) || (chunkIndex as number) < 0 || (carry !== null && typeof carry !== 'string')) {
    return json(400, { error: 'bad_request' });
  }
  if (text.length > MAX_CHUNK_CHARS || (carry?.length ?? 0) > MAX_CHUNK_CHARS) return json(413, { error: 'too_large' });

  const gen = await deps.db.getGeneration(generationId);
  if (!gen || gen.user_id !== userId) return json(404, { error: 'not_found' });
  if (!(await deps.db.claimChunkCall(generationId, userId))) return json(409, { error: 'chunk_cap' });

  let parsed;
  try {
    const raw = await deps.groq({ apiKey: deps.apiKey, model: deps.model, system: GENERATE_SYSTEM, user: buildChunkPrompt({ text, carry }), maxTokens: 8000 });
    parsed = parseGeneratedChunk(raw, { extraSituationKeys: carry ? [CARRY_KEY] : [] });
  } catch (e) {
    if (e instanceof GroqRateLimitError) {
      await deps.db.releaseChunkCall(generationId); // Groq did no work, so this attempt doesn't count toward the cap
      return json(429, { error: 'rate_limited', retryAfterMs: e.retryAfterMs });
    }
    if (e instanceof SchemaError || e instanceof SyntaxError) return json(502, { error: 'bad_ai_output' });
    throw e;
  }

  const { chunk, dropped } = parsed;
  // Store the document's own wording so the same situation seen from two chunks dedupes to one row.
  const fromSource = sourceSituations(text);
  const canonical = (t: string) => fromSource.find((r) => signature(r) === signature(t)) ?? t;
  const keyToText: Record<string, string> = Object.fromEntries(chunk.situations.map((s) => [s.key, canonical(s.text)]));
  if (carry) keyToText[CARRY_KEY] = carry;
  const used = [...new Set(chunk.cards.flatMap((c) => (c.type === 'mcq' && c.situation_key ? [keyToText[c.situation_key]] : [])))];
  const textToId = used.length ? await deps.db.upsertSituations(gen.deck_id, used) : {};

  const rows: CardInsert[] = chunk.cards.map((c, i) => {
    const position = (c.type === 'mcq' ? c.source_number : null) ?? (chunkIndex as number) * 1000 + i;
    const common = { deck_id: gen.deck_id, position, rationale: c.rationale, answer_status: 'suggested' as const };
    return c.type === 'mcq'
      ? { ...common, type: 'mcq', situation_id: c.situation_key ? textToId[keyToText[c.situation_key]] ?? null : null, source_number: c.source_number, stem: c.stem, choices: c.choices, correct_index: c.correct_index, front: null, back: null }
      : { ...common, type: 'basic', situation_id: null, source_number: null, stem: null, choices: null, correct_index: null, front: c.front, back: c.back };
  });
  const inserted = rows.length ? await deps.db.insertCards(rows) : 0;
  // Rows not inserted collided with a question number already in the deck (chunk overlap or restarted numbering).
  return json(200, { inserted, dropped, skipped: rows.length - inserted });
}
