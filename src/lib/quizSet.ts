import type { CardRow } from '../data/types';
import type { Rating } from './srs';

export type QuizSetKind = 'all' | 'due' | 'missed' | 'unconfirmed';
export const QUIZ_SETS: { kind: QuizSetKind; label: string }[] = [
  { kind: 'all', label: 'All' },
  { kind: 'due', label: 'Due' },
  { kind: 'missed', label: 'Missed' },
  { kind: 'unconfirmed', label: 'Unverified' },
];

export function buildQuizSet(
  cards: CardRow[],
  kind: QuizSetKind,
  ctx: { dueIds: Set<string>; lastRatings: Record<string, Rating> },
): CardRow[] {
  const keep = {
    all: () => true,
    due: (c: CardRow) => ctx.dueIds.has(c.id),
    missed: (c: CardRow) => ctx.lastRatings[c.id] === 1,
    unconfirmed: (c: CardRow) => c.answer_status === 'suggested',
  }[kind];
  return cards.filter(keep).sort((a, b) => a.position - b.position);
}
