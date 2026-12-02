import { get, set } from 'idb-keyval';
import type { Rating } from '../srs';

export type QueuedReview = {
  id: string;
  userId: string;
  cardId: string;
  deckId: string;
  rating: Rating;
  source: 'flashcards' | 'quiz';
  at: string;
};

const key = (userId: string) => `queue:${userId}`;
const byTime = (a: QueuedReview, b: QueuedReview) => a.at.localeCompare(b.at);

export async function pending(userId: string): Promise<QueuedReview[]> {
  return ((await get<QueuedReview[]>(key(userId))) ?? []).sort(byTime);
}

/** `id` should be the id the review was first sent with, so a half-finished online attempt is never stored twice. */
export async function enqueue(r: Omit<QueuedReview, 'id'> & { id?: string }): Promise<void> {
  const all = await pending(r.userId);
  await set(key(r.userId), [...all, { ...r, id: r.id ?? crypto.randomUUID() }]);
}

/** Sends reviews oldest first; each leaves the queue only once sent. Stops at the first failure to keep order. */
export async function flush(userId: string, send: (r: QueuedReview) => Promise<void>): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  for (const r of await pending(userId)) {
    try {
      await send(r);
    } catch {
      return { sent, failed: 1 };
    }
    await set(key(userId), (await pending(userId)).filter((x) => x.id !== r.id));
    sent++;
  }
  return { sent, failed: 0 };
}
