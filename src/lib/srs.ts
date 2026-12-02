import { createEmptyCard, fsrs, type Card, type Grade } from 'ts-fsrs';

export type Rating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy
/** ts-fsrs Card as stored in jsonb (dates as ISO strings). */
export type SrsState = Omit<Card, 'due' | 'last_review'> & { due: string; last_review?: string };

const scheduler = fsrs();

function revive(s: SrsState): Card {
  return { ...s, due: new Date(s.due), last_review: s.last_review ? new Date(s.last_review) : undefined } as Card;
}

export function schedule(prev: SrsState | null, rating: Rating, now: Date): { state: SrsState; due: Date } {
  const card = prev ? revive(prev) : createEmptyCard(now);
  const next = scheduler.next(card, now, rating as Grade).card;
  return {
    state: { ...next, due: next.due.toISOString(), last_review: next.last_review?.toISOString() } as SrsState,
    due: next.due,
  };
}

export function ratingFromQuiz(correct: boolean): Rating {
  return correct ? 3 : 1;
}
