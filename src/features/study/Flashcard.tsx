import { useEffect } from 'react';
import { Idea01Icon, VolumeHighIcon } from '@hugeicons/core-free-icons';
import type { CardRow, SituationRow } from '../../data/types';
import { Icon } from '../../components/Icon';
import { McqView } from '../../components/McqView';

type Props = {
  card: CardRow;
  situation: SituationRow | null;
  flipped: boolean;
  picked: number | null;
  showChoices: boolean;
  onToggleChoices: () => void;
  onPick: (index: number) => void;
};

const iconButton = 'flex min-h-tap min-w-tap items-center justify-center rounded-sheet text-muted hover:bg-raised hover:text-ink';

/** One side of a flashcard: the question alone, or the answer alone. Choices are an optional hint. */
export function Flashcard({ card, situation, flipped, picked, showChoices, onToggleChoices, onPick }: Props) {
  const mcq = card.type === 'mcq';
  const question = (mcq ? card.stem : card.front) ?? '';
  const answer = (mcq ? card.choices?.[card.correct_index ?? 0] : card.back) ?? '';
  const canSpeak = typeof speechSynthesis !== 'undefined';

  const read = () => {
    const text = flipped ? answer : [situation?.text, question, ...(showChoices ? card.choices ?? [] : [])].filter(Boolean).join('. ');
    speechSynthesis.cancel();
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  };
  // Stop reading when the side or the card changes.
  useEffect(() => () => { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); }, [card.id, flipped]);

  return (
    <>
      <div>
        <div className="-mt-2 mb-2 flex min-h-tap items-center justify-between">
          <p className="font-mark text-xs font-bold uppercase tracking-widest text-muted">{flipped ? 'Answer' : 'Question'}</p>
          <div className="-mr-2 flex">
            {canSpeak && (
              <button type="button" aria-label="Read aloud" title="Read aloud" onClick={read} className={iconButton}>
                <Icon icon={VolumeHighIcon} />
              </button>
            )}
            {mcq && !flipped && (
              <button type="button" aria-label="Show choices" title="Show choices" aria-pressed={showChoices} onClick={onToggleChoices} className={`${iconButton} ${showChoices ? 'bg-accent-soft text-ink' : ''}`}>
                <Icon icon={Idea01Icon} />
              </button>
            )}
          </div>
        </div>

        {flipped ? (
          <div className="max-w-prose">
            {picked !== null && (
              <p className={`mb-3 font-mark font-bold ${picked === card.correct_index ? 'text-green-800' : 'text-pen'}`} role="status">
                {picked === card.correct_index ? 'Correct' : 'Incorrect'}
              </p>
            )}
            <p className="text-xl font-bold leading-snug"><span className="hl-green swipe-in">{answer}</span></p>
            {picked !== null && picked !== card.correct_index && (
              <p className="mt-3 text-muted">You picked <span className="pen-strike">{card.choices?.[picked]}</span></p>
            )}
          </div>
        ) : mcq ? (
          <McqView card={card} situation={situation} showAnswer={false} onPick={onPick} hideChoices={!showChoices} />
        ) : (
          <p className="max-w-prose text-[19px] font-bold leading-snug">{question}</p>
        )}
      </div>

      {!flipped && (
        <p className="mt-auto pt-6 text-sm text-muted">
          <span className="sm:hidden">Tap to flip</span>
          <span className="hidden sm:inline">Click or press <kbd className="rounded-sheet border border-line bg-bg px-1.5 py-0.5 font-mark text-xs">Space</kbd> to flip</span>
        </p>
      )}
    </>
  );
}
