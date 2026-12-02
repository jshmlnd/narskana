import { handle } from './handler.ts';
import { fakeDeps } from '../_shared/testing.ts';
import { GroqRateLimitError } from '../_shared/groq.ts';

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });
const stale = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, stem: `Q${i}`, choices: ['a', 'b'], correct_index: 1, situation: null }));
const echo = (opts: { user: string }) => ({
  rationales: [...opts.user.matchAll(/id: (\S+)/g)].map((m) => ({ id: m[1], rationale: `new ${m[1]}` })),
});

it('404 when the deck is not the caller’s', async () => {
  const deps = fakeDeps();
  deps.db.deckOwner.mockResolvedValue('someone-else');
  expect((await handle(post({ deckId: 'deck1' }), deps)).status).toBe(404);
});

it('rewrites all stale cards in batches of 10', async () => {
  const deps = fakeDeps();
  deps.db.staleCards.mockResolvedValue(stale(23));
  deps.db.consumeUsage.mockResolvedValue(23);
  deps.groq.mockImplementation(echo);
  const res = await handle(post({ deckId: 'deck1' }), deps);
  expect(await res.json()).toEqual({ rewritten: 23, remainingStale: 0 });
  expect(deps.groq).toHaveBeenCalledTimes(3);
  expect(deps.db.saveRationale).toHaveBeenCalledTimes(23);
  expect(deps.db.saveRationale).toHaveBeenCalledWith('c0', 'new c0', 1); // only if the answer is still the one explained
  expect(deps.db.consumeUsage).toHaveBeenCalledWith('user1', 'rationale', '2026-12-02', 200, 23);
});

it('only rewrites what the daily cap grants', async () => {
  const deps = fakeDeps();
  deps.db.staleCards.mockResolvedValue(stale(23));
  deps.db.consumeUsage.mockResolvedValue(5);
  deps.db.countStale.mockResolvedValue(18);
  deps.groq.mockImplementation(echo);
  const res = await handle(post({ deckId: 'deck1' }), deps);
  expect(await res.json()).toEqual({ rewritten: 5, remainingStale: 18 });
  expect(deps.db.saveRationale).toHaveBeenCalledTimes(5);
});

it('ignores rationales for ids outside the batch', async () => {
  const deps = fakeDeps();
  deps.db.staleCards.mockResolvedValue(stale(1));
  deps.db.consumeUsage.mockResolvedValue(1);
  deps.groq.mockResolvedValue({ rationales: [{ id: 'c0', rationale: 'ok' }, { id: 'intruder', rationale: 'x' }] });
  await handle(post({ deckId: 'deck1' }), deps);
  expect(deps.db.saveRationale).toHaveBeenCalledTimes(1);
  expect(deps.db.saveRationale).toHaveBeenCalledWith('c0', 'ok', 1);
});

it('passes rate limits back and saves nothing', async () => {
  const deps = fakeDeps();
  deps.db.staleCards.mockResolvedValue(stale(3));
  deps.db.consumeUsage.mockResolvedValue(3);
  deps.groq.mockRejectedValue(new GroqRateLimitError(4000));
  const res = await handle(post({ deckId: 'deck1' }), deps);
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ error: 'rate_limited', retryAfterMs: 4000 });
  expect(deps.db.saveRationale).not.toHaveBeenCalled();
});

it('does nothing (and uses no quota) when nothing is stale', async () => {
  const deps = fakeDeps();
  const res = await handle(post({ deckId: 'deck1' }), deps);
  expect(await res.json()).toEqual({ rewritten: 0, remainingStale: 0 });
  expect(deps.db.consumeUsage).not.toHaveBeenCalled();
});

it('does not count an explanation skipped because the answer changed mid-rewrite', async () => {
  const deps = fakeDeps();
  deps.db.staleCards.mockResolvedValue(stale(2));
  deps.db.consumeUsage.mockResolvedValue(2);
  deps.db.countStale.mockResolvedValue(1);
  deps.groq.mockImplementation(echo);
  deps.db.saveRationale.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const res = await handle(post({ deckId: 'deck1' }), deps);
  expect(await res.json()).toEqual({ rewritten: 1, remainingStale: 1 });
});
