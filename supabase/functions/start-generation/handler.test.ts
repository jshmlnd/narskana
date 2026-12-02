import { handle } from './handler.ts';
import { fakeDeps } from '../_shared/testing.ts';

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });

it('401 without a user', async () => {
  const deps = fakeDeps({ userId: null });
  expect((await handle(post({ filename: 'a.pdf' }), deps)).status).toBe(401);
});

it('429 daily_limit when no generations left, without creating a deck', async () => {
  const deps = fakeDeps();
  deps.db.consumeUsage.mockResolvedValue(0);
  const res = await handle(post({ filename: 'a.pdf' }), deps);
  expect(res.status).toBe(429);
  expect(await res.json()).toEqual({ error: 'daily_limit', limit: 5 });
  expect(deps.db.createDraftDeck).not.toHaveBeenCalled();
});

it('creates a draft deck titled after the file and a generation', async () => {
  const deps = fakeDeps();
  const res = await handle(post({ filename: 'RECALL 3 - NP1.pdf' }), deps);
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ generationId: 'gen1', deckId: 'deck1' });
  expect(deps.db.consumeUsage).toHaveBeenCalledWith('user1', 'generation', '2026-12-02', 5, 1);
  expect(deps.db.createDraftDeck).toHaveBeenCalledWith('user1', 'RECALL 3 - NP1.pdf', 'RECALL 3 - NP1');
});

it('paid users are unlimited', async () => {
  const deps = fakeDeps();
  deps.db.getPlan.mockResolvedValue('paid');
  await handle(post({ filename: 'a.pdf' }), deps);
  expect(deps.db.consumeUsage).toHaveBeenCalledWith('user1', 'generation', '2026-12-02', null, 1);
});

it('400 without a filename', async () => {
  expect((await handle(post({}), fakeDeps())).status).toBe(400);
});
