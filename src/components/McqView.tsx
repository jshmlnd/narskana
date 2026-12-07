import type { CardRow, SituationRow } from '../data/types';
import { SituationBlock } from './SituationBlock';
import { UnverifiedBadge } from './UnverifiedBadge';

export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

type Props = {
  card: CardRow;
  situation: SituationRow | null;
  showAnswer: boolean;
  /** Highlights a picked choice (quiz). */
  picked?: number | null;
  /** When set, choices are buttons until the answer is shown. */
  onPick?: (index: number) => void;
};

export function McqView({ card, situation, showAnswer, picked = null, onPick }: Props) {
  return (
    <div>
      {situation && <SituationBlock text={situation.text} />}
      <p className="mb-4 text-lg font-medium leading-snug">
        {card.source_number != null && <span className="mr-2 text-muted">{card.source_number}.</span>}
        {card.stem}
      </p>
      <ol className="space-y-2">
        {(card.choices ?? []).map((choice, i) => {
          const correct = showAnswer && i === card.correct_index;
          const wrongPick = showAnswer && picked === i && !correct;
          return (
            <li
              key={i}
              data-correct={correct ? 'true' : undefined}
              className={`flex min-h-tap items-start gap-3 rounded-xl border px-3 py-2 ${
                correct ? 'border-emerald-500/70 bg-emerald-500/10' : wrongPick ? 'border-red-500/60 bg-red-500/10' : 'border-line bg-surface'
              }`}
            >
              {onPick && !showAnswer ? (
                <button type="button" aria-label={`${LETTERS[i]}. ${choice}`} onClick={() => onPick(i)} className="-mx-3 -my-2 flex min-h-tap flex-1 items-start gap-3 rounded-xl px-3 py-2 text-left hover:bg-raised">
                  <span className="font-semibold text-muted">{LETTERS[i]}.</span>
                  <span>{choice}</span>
                </button>
              ) : (
                <>
                  <span className="font-semibold text-muted">{LETTERS[i]}.</span>
                  <span>{choice}</span>
                </>
              )}
            </li>
          );
        })}
      </ol>
      {showAnswer && <AnswerNotes card={card} />}
    </div>
  );
}

export function AnswerNotes({ card }: { card: CardRow }) {
  return (
    <div className="mt-4 space-y-2">
      {card.answer_status === 'suggested' && <UnverifiedBadge />}
      {card.rationale && <p className="text-sm text-zinc-300">{card.rationale}</p>}
      {card.rationale_stale && <p className="text-xs text-amber-300">Explanation may not match the answer</p>}
    </div>
  );
}
