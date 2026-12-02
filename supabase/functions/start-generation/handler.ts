import type { Deps } from '../_shared/types.ts';
import { LIMITS, manilaDay } from '../_shared/limits.ts';
import { json, readJson } from '../_shared/http.ts';

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const userId = await deps.userId(req);
  if (!userId) return json(401, { error: 'unauthorized' });
  const body = await readJson(req);
  const filename = typeof body?.filename === 'string' ? body.filename.trim().slice(0, 200) : '';
  if (!filename) return json(400, { error: 'bad_request' });

  const plan = await deps.db.getPlan(userId);
  const limit = LIMITS[plan].generation;
  const granted = await deps.db.consumeUsage(userId, 'generation', manilaDay(deps.now()), limit, 1);
  if (granted < 1) return json(429, { error: 'daily_limit', limit });

  const title = filename.replace(/\.[^.]+$/, '') || filename;
  const deckId = await deps.db.createDraftDeck(userId, filename, title);
  const generationId = await deps.db.createGeneration(userId, deckId);
  return json(200, { generationId, deckId });
}
