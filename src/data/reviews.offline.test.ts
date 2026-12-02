import 'fake-indexeddb/auto';
import { clear } from 'idb-keyval';
import type { CardRow } from './types';

// The network is down: every query fails the way fetch does offline.
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'u1' } } } }) },
    from: () => { throw new TypeError('Failed to fetch'); },
  },
}));

import { getStudyQueue, recordReview } from './reviews';
import { listCards } from './cards';
import { saveSnapshot, loadSnapshot } from '../lib/offline/store';
import { pending } from '../lib/offline/queue';

const card = (id: string, position: number): CardRow => ({
  id, deck_id: 'd1', position, type: 'basic', situation_id: null, source_number: null, stem: null, choices: null, correct_index: null,
  front: `F${id}`, back: 'B', rationale: '', answer_status: 'confirmed', rationale_stale: false, updated_at: '',
});
const now = new Date('2026-12-02T12:00:00Z');

beforeEach(async () => {
  await clear();
  await saveSnapshot('u1', {
    deckId: 'd1',
    savedAt: now.toISOString(),
    cards: [card('c1', 1), card('c2', 2), card('c3', 3)],
    situations: {},
    states: {
      c1: { state: { due: '2026-12-01T00:00:00.000Z' } as never, due: '2026-12-01T00:00:00.000Z' }, // due
      c2: { state: { due: '2026-12-30T00:00:00.000Z' } as never, due: '2026-12-30T00:00:00.000Z' }, // not due
    },
  });
});

it('builds the study queue from the saved deck', async () => {
  expect((await getStudyQueue('d1', now)).map((c) => c.id)).toEqual(['c1', 'c3']);
});

it('lists cards from the saved deck', async () => {
  expect((await listCards('d1')).cards.map((c) => c.id)).toEqual(['c1', 'c2', 'c3']);
});

it('queues a review offline and keeps the session going', async () => {
  await expect(recordReview('c3', 3, 'flashcards', now)).resolves.toBeUndefined();
  expect(await pending('u1')).toMatchObject([{ cardId: 'c3', deckId: 'd1', rating: 3, at: now.toISOString() }]);
  expect((await loadSnapshot('u1', 'd1'))!.states.c3).toBeDefined();
});

it('explains when a deck was never opened online', async () => {
  await expect(getStudyQueue('d2', now)).rejects.toMatchObject({ code: 'offline_no_snapshot' });
});

it('queues an offline review under the same id its first attempt used', async () => {
  const spy = vi.spyOn(crypto, 'randomUUID').mockReturnValueOnce('11111111-1111-1111-1111-111111111111').mockReturnValue('22222222-2222-2222-2222-222222222222');
  await recordReview('c3', 3, 'flashcards', now);
  expect((await pending('u1'))[0].id).toBe('11111111-1111-1111-1111-111111111111');
  spy.mockRestore();
});
