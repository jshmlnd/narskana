import type { CardRow, SituationRow } from '../../data/types';
import { LETTERS } from '../../components/McqView';

export type ExportRow = {
  number: string;
  situation: string | null;
  question: string;
  choices: string[];
  answer: string;
  explanation: string;
  unverified: boolean;
};

/** Cards in deck order, flattened for export. A situation is printed only before the first card that uses it. */
export function toRows(cards: CardRow[], situations: Record<string, SituationRow>): ExportRow[] {
  const shown = new Set<string>();
  return [...cards]
    .sort((a, b) => a.position - b.position)
    .map((c, i) => {
      const sid = c.situation_id && situations[c.situation_id] ? c.situation_id : null;
      const situation = sid && !shown.has(sid) ? situations[sid].text : null;
      if (sid) shown.add(sid);
      const mcq = c.type === 'mcq';
      return {
        number: String(c.source_number ?? i + 1),
        situation,
        question: (mcq ? c.stem : c.front) ?? '',
        choices: mcq ? (c.choices ?? []).map((ch, j) => `${LETTERS[j]}. ${ch}`) : [],
        answer: mcq ? `${LETTERS[c.correct_index ?? 0]}. ${c.choices?.[c.correct_index ?? 0] ?? ''}` : c.back ?? '',
        explanation: c.rationale,
        unverified: c.answer_status === 'suggested',
      };
    });
}
