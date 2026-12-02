import type { CardRow } from '../data/types';

export function applyAnswer(card: Pick<CardRow, 'correct_index' | 'rationale_stale'>, newIndex: number) {
  const answerChanged = newIndex !== card.correct_index;
  return {
    patch: {
      correct_index: newIndex,
      answer_status: 'confirmed' as const,
      rationale_stale: card.rationale_stale || answerChanged,
    },
    answerChanged,
  };
}
