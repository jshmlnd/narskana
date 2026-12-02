import type { Deps } from '../_shared/types.ts';
import { json, readJson } from '../_shared/http.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';
import { LIMITS, manilaDay } from '../_shared/limits.ts';
import { TUTOR_SYSTEM, buildTutorContext } from '../_shared/prompts.ts';
import { pickRelated } from '../_shared/related.ts';

export const MAX_MESSAGE_CHARS = 1000;
const HISTORY_TURNS = 10;

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const userId = await deps.userId(req);
  if (!userId) return json(401, { error: 'unauthorized' });
  const body = await readJson(req);
  const deckId = body?.deckId;
  const cardId = body?.cardId ?? null;
  const message = typeof body?.message === 'string' ? body.message.trim() : '';
  if (typeof deckId !== 'string' || (cardId !== null && typeof cardId !== 'string') || !message || message.length > MAX_MESSAGE_CHARS) {
    return json(400, { error: 'bad_request' });
  }

  // Access is checked before any quota is used.
  const deck = await deps.db.readableDeck(userId, deckId);
  if (!deck) return json(404, { error: 'not_found' });
  const cards = await deps.db.tutorCards(deckId);
  const current = cardId ? cards.find((c) => c.id === cardId) : null;
  if (cardId && !current) return json(404, { error: 'not_found' });

  const limit = LIMITS[await deps.db.getPlan(userId)].tutor;
  const day = manilaDay(deps.now());
  if ((await deps.db.consumeUsage(userId, 'tutor', day, limit, 1)) < 1) {
    return json(429, { error: 'daily_limit', limit });
  }

  const context = buildTutorContext(deck.title, current ?? null, pickRelated(cards, message, cardId));
  let reply: unknown;
  try {
    const raw = (await deps.groq({
      apiKey: deps.apiKey,
      model: deps.tutorModel,
      system: TUTOR_SYSTEM,
      history: await deps.db.tutorHistory(userId, deckId, HISTORY_TURNS),
      user: `${context}\n\nSTUDENT: ${message}`,
      maxTokens: 400,
    })) as { reply?: unknown } | null;
    reply = raw?.reply;
  } catch (e) {
    await deps.db.refundUsage(userId, 'tutor', day, 1); // no answer, so it doesn't count against her 10
    if (e instanceof GroqRateLimitError) return json(429, { error: 'rate_limited', retryAfterMs: e.retryAfterMs });
    if (e instanceof SyntaxError) return json(502, { error: 'bad_ai_output' });
    throw e;
  }
  if (typeof reply !== 'string' || !reply.trim()) {
    await deps.db.refundUsage(userId, 'tutor', day, 1);
    return json(502, { error: 'bad_ai_output' });
  }

  await deps.db.saveTutorMessages(userId, deckId, cardId, message, reply.trim());
  return json(200, { reply: reply.trim() });
}
