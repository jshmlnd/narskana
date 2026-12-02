import type { Deps } from '../_shared/types.ts';
import { json, readJson } from '../_shared/http.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';
import { LIMITS, manilaDay } from '../_shared/limits.ts';
import { RATIONALE_SYSTEM, buildRationalePrompt } from '../_shared/prompts.ts';

const MAX_PER_CALL = 50;
const BATCH = 10;

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const userId = await deps.userId(req);
  if (!userId) return json(401, { error: 'unauthorized' });
  const body = await readJson(req);
  const deckId = body?.deckId;
  if (typeof deckId !== 'string') return json(400, { error: 'bad_request' });
  if ((await deps.db.deckOwner(deckId)) !== userId) return json(404, { error: 'not_found' });

  const stale = await deps.db.staleCards(deckId, MAX_PER_CALL);
  if (!stale.length) return json(200, { rewritten: 0, remainingStale: 0 });

  const plan = await deps.db.getPlan(userId);
  const granted = await deps.db.consumeUsage(userId, 'rationale', manilaDay(deps.now()), LIMITS[plan].rationale, stale.length);
  const todo = stale.slice(0, granted);

  let rewritten = 0;
  try {
    for (let i = 0; i < todo.length; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      const byId = new Map(batch.map((c) => [c.id, c]));
      const raw = (await deps.groq({ apiKey: deps.apiKey, model: deps.model, system: RATIONALE_SYSTEM, user: buildRationalePrompt(batch), maxTokens: 2000 })) as { rationales?: unknown };
      const items = Array.isArray(raw?.rationales) ? raw.rationales : [];
      for (const item of items as { id?: unknown; rationale?: unknown }[]) {
        if (typeof item?.id !== 'string' || !byId.has(item.id) || typeof item.rationale !== 'string' || !item.rationale.trim()) continue;
        const explained = byId.get(item.id)!;
        byId.delete(item.id); // a duplicate id in the reply must not be saved twice
        // Saved only if the answer wasn't changed again while Groq was writing.
        if (await deps.db.saveRationale(item.id, item.rationale.trim(), explained.correct_index)) rewritten++;
      }
    }
  } catch (e) {
    if (e instanceof GroqRateLimitError) return json(429, { error: 'rate_limited', retryAfterMs: e.retryAfterMs });
    if (e instanceof SyntaxError) return json(502, { error: 'bad_ai_output' });
    throw e;
  }

  const remainingStale = granted < stale.length || stale.length === MAX_PER_CALL ? await deps.db.countStale(deckId) : stale.length - rewritten;
  return json(200, { rewritten, remainingStale });
}
