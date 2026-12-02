import 'fake-indexeddb/auto';
import { clear } from 'idb-keyval';

// A tiny fake of the review tables: logs keyed by client_id, like the database's unique constraint.
const logs = vi.hoisted(() => new Map<string, unknown>());
vi.mock('../lib/supabase', () => {
  const chain = (result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order']) c[m] = () => c;
    c.maybeSingle = () => Promise.resolve({ data: null, error: null });
    c.then = (r: (v: unknown) => unknown) => Promise.resolve(result).then(r);
    return c;
  };
  return {
    supabase: {
      auth: { getSession: () => Promise.resolve({ data: { session: { user: { id: 'u1' } } } }) },
      from: (table: string) => ({
        select: () => chain({ data: [], error: null }),
        upsert: (row: Record<string, unknown> | Record<string, unknown>[]) => {
          if (table !== 'review_logs') return chain({ error: null });
          const r = (Array.isArray(row) ? row[0] : row) as { client_id: string };
          const fresh = !logs.has(r.client_id);
          if (fresh) logs.set(r.client_id, r);
          return chain({ data: fresh ? [r] : [], error: null });
        },
      }),
    },
  };
});

import { syncPendingReviews } from './reviews';
import { enqueue } from '../lib/offline/queue';

beforeEach(async () => { await clear(); logs.clear(); });

it('two syncs at once send each offline review only once', async () => {
  for (const at of ['2026-12-02T10:01:00Z', '2026-12-02T10:02:00Z', '2026-12-02T10:03:00Z']) {
    await enqueue({ userId: 'u1', cardId: `c${at.slice(15, 16)}`, deckId: 'd1', rating: 3, source: 'flashcards', at });
  }
  await Promise.all([syncPendingReviews(), syncPendingReviews()]);
  expect(logs.size).toBe(3);
});
