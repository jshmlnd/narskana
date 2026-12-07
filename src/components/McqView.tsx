import type { CardRow, SituationRow } from '../data/types';
import { SituationBlock } from './SituationBlock';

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
      <p className="mb-5 text-[19px] font-bold leading-snug">
        {card.source_number != null && <span className="mr-2 font-mark text-muted">{card.source_number}.</span>}
        {card.stem}
      </p>
      <ol className="space-y-2">
        {(card.choices ?? []).map((choice, i) => {
          const correct = showAnswer && i === card.correct_index;
          const wrongPick = showAnswer && picked === i && !correct;
          // Correct gets a green swipe drawn in; a wrong pick gets the red pen.
          const text = correct ? 'hl-green swipe-in' : wrongPick ? 'pen-strike' : '';
          return (
            <li
              key={i}
              data-correct={correct ? 'true' : undefined}
              data-wrong={wrongPick ? 'true' : undefined}
              className={`flex min-h-tap items-start gap-3 rounded-sheet border px-3 py-2.5 ${
                correct ? 'border-green-700 bg-surface' : wrongPick ? 'border-pen bg-surface' : 'border-line bg-surface'
              }`}
            >
              {onPick && !showAnswer ? (
                <button type="button" aria-label={`${LETTERS[i]}. ${choice}`} onClick={() => onPick(i)} className="-mx-3 -my-2.5 flex min-h-tap flex-1 items-start gap-3 rounded-sheet px-3 py-2.5 text-left hover:bg-accent-soft">
                  <span className="font-mark font-bold text-muted">{LETTERS[i]}.</span>
                  <span>{choice}</span>
                </button>
              ) : (
                <>
                  <span className={`font-mark font-bold ${correct ? 'text-green-800' : wrongPick ? 'text-pen' : 'text-muted'}`}>{LETTERS[i]}.</span>
                  <span><span className={text}>{choice}</span></span>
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
      {card.rationale && (
        <div className="max-w-prose">
          <p className="font-mark text-xs font-bold uppercase tracking-wide text-muted">Explanation</p>
          <p className="mt-1 text-[15px] leading-relaxed text-ink/85">{card.rationale}</p>
        </div>
      )}
      {card.rationale_stale && <p className="font-mark text-xs text-amber-900">Explanation may not match the answer</p>}
    </div>
  );
}
