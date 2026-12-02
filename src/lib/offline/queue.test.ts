import 'fake-indexeddb/auto';
import { clear } from 'idb-keyval';

beforeEach(() => clear());

const r = (userId: string, cardId: string, at: string) => ({ userId, cardId, deckId: 'd1', rating: 3 as const, source: 'flashcards' as const, at });

it('keeps reviews in the order they happened', async () => {
  const { enqueue, pending } = await import('./queue');
  await enqueue(r('u1', 'c2', '2026-12-02T10:02:00Z'));
  await enqueue(r('u1', 'c1', '2026-12-02T10:01:00Z'));
  await enqueue(r('u1', 'c3', '2026-12-02T10:03:00Z'));
  expect((await pending('u1')).map((x) => x.cardId)).toEqual(['c1', 'c2', 'c3']);
});

it('stops at the first failure, keeping order, and finishes later', async () => {
  const { enqueue, pending, flush } = await import('./queue');
  for (const [c, t] of [['c1', '01'], ['c2', '02'], ['c3', '03']]) await enqueue(r('u1', c, `2026-12-02T10:${t}:00Z`));
  const sent: string[] = [];
  const result = await flush('u1', async (x) => {
    if (x.cardId === 'c2') throw new TypeError('Failed to fetch');
    sent.push(x.cardId);
  });
  expect(result).toEqual({ sent: 1, failed: 1 });
  expect((await pending('u1')).map((x) => x.cardId)).toEqual(['c2', 'c3']);
  await flush('u1', async (x) => { sent.push(x.cardId); });
  expect(sent).toEqual(['c1', 'c2', 'c3']);
  expect(await pending('u1')).toEqual([]);
});

it("keeps each user's reviews apart", async () => {
  const { enqueue, pending } = await import('./queue');
  await enqueue(r('a', 'c1', '2026-12-02T10:00:00Z'));
  expect(await pending('b')).toEqual([]);
});

it('survives a page reload', async () => {
  const first = await import('./queue');
  await first.enqueue(r('u1', 'c1', '2026-12-02T10:00:00Z'));
  vi.resetModules();
  const fresh = await import('./queue');
  expect(await fresh.pending('u1')).toHaveLength(1);
});
