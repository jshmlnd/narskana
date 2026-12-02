import type { CardInsert, Deps } from '../_shared/types.ts';
import { json, readJson } from '../_shared/http.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';
import { parseGeneratedChunk, SchemaError } from '../_shared/schema.ts';
import { GENERATE_SYSTEM, buildChunkPrompt } from '../_shared/prompts.ts';

export const MAX_CHUNK_CHARS = 16_000;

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
    parsed = parseGeneratedChunk(raw);
  } catch (e) {
    if (e instanceof GroqRateLimitError) return json(429, { error: 'rate_limited', retryAfterMs: e.retryAfterMs });
    if (e instanceof SchemaError || e instanceof SyntaxError) return json(502, { error: 'bad_ai_output' });
    throw e;
  }

  const { chunk, dropped } = parsed;
  const keyToText = Object.fromEntries(chunk.situations.map((s) => [s.key, s.text]));
  const textToId = chunk.situations.length ? await deps.db.upsertSituations(gen.deck_id, [...new Set(chunk.situations.map((s) => s.text))]) : {};

  const rows: CardInsert[] = chunk.cards.map((c, i) => {
    const position = (c.type === 'mcq' ? c.source_number : null) ?? (chunkIndex as number) * 1000 + i;
    const common = { deck_id: gen.deck_id, position, rationale: c.rationale, answer_status: 'suggested' as const };
    return c.type === 'mcq'
      ? { ...common, type: 'mcq', situation_id: c.situation_key ? textToId[keyToText[c.situation_key]] ?? null : null, source_number: c.source_number, stem: c.stem, choices: c.choices, correct_index: c.correct_index, front: null, back: null }
      : { ...common, type: 'basic', situation_id: null, source_number: null, stem: null, choices: null, correct_index: null, front: c.front, back: c.back };
  });
  const inserted = rows.length ? await deps.db.insertCards(rows) : 0;
  return json(200, { inserted, dropped });
}
