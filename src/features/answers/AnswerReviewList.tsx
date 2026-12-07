import { Icon } from '../../components/Icon';
import { Tick02Icon } from '@hugeicons/core-free-icons';
import { useEffect, useRef, useState } from 'react';
import { confirmAnswer, deleteCard, setAnswer, updateCard } from '../../data/cards';
import type { CardRow, SituationRow } from '../../data/types';
import { LETTERS } from '../../components/McqView';
import { SituationBlock } from '../../components/SituationBlock';
import { UnverifiedBadge } from '../../components/UnverifiedBadge';
import { Button } from '../../components/Button';
import { CardEditor, type CardFields } from '../decks/CardEditor';
import type { RewriteStatus } from './useRationaleRewrite';

type Props = {
  cards: CardRow[];
  situations: Record<string, SituationRow>;
  mode: 'draft' | 'check';
  onAnswerChanged(): void;
  rewriteStatus: RewriteStatus;
  onRetryRewrite(): void;
};

export function AnswerReviewList({ cards: initial, situations, mode, onAnswerChanged, rewriteStatus, onRetryRewrite }: Props) {
  const [cards, setCards] = useState(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refs = useRef(new Map<string, HTMLLIElement>());

  // Reset only when the server rows actually change (a reload), not on every parent re-render.
  const serverKey = initial.map((c) => `${c.id}@${c.updated_at}`).join('|');
  useEffect(() => setCards(initial), [serverKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const replace = (c: CardRow) => setCards((cs) => cs.map((x) => (x.id === c.id ? c : x)));

  function advance(from: string) {
    const i = cards.findIndex((c) => c.id === from);
    const next = cards.slice(i + 1).find((c) => c.type === 'mcq' && c.answer_status === 'suggested') ?? cards[i + 1];
    if (next) refs.current.get(next.id)?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  }

  async function pick(card: CardRow, index: number) {
    setError(null);
    try {
      const r = index === card.correct_index ? await confirmAnswer(card) : await setAnswer(card, index);
      replace(r.card);
      if (r.answerChanged) onAnswerChanged();
      advance(card.id);
    } catch {
      setError("Couldn't save. Check your connection and tap again.");
    }
  }

  async function saveEdit(card: CardRow, f: CardFields) {
    const moved = f.type === 'mcq' && card.type === 'mcq' && f.correct_index !== card.correct_index;
    let saved = await updateCard(card.id, {
      type: f.type, stem: f.stem ?? null, choices: f.choices ?? null, correct_index: f.correct_index ?? null,
      front: f.front ?? null, back: f.back ?? null, rationale: f.rationale ?? '',
    });
    if (moved) {
      saved = (await setAnswer({ ...saved, correct_index: card.correct_index }, f.correct_index!)).card;
      onAnswerChanged();
    }
    replace(saved);
    setEditing(null);
  }

  const confirmedCount = cards.filter((c) => c.answer_status === 'confirmed').length;

  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 mb-3 border-b border-ink/50 bg-surface/95 px-4 py-2 backdrop-blur">
        <p className="text-sm font-medium">{confirmedCount}/{cards.length} confirmed</p>
        {error && <p className="text-sm text-pen" role="alert">{error}</p>}
      </div>
      <ol className="space-y-3">
        {cards.map((card) => {
          const situation = card.situation_id ? situations[card.situation_id] : null;
          return (
            <li key={card.id} id={`card-${card.id}`} ref={(el) => { if (el) refs.current.set(card.id, el); }} className="rounded-sheet border border-line bg-surface p-4">
              {editing === card.id ? (
                <CardEditor initial={card} onSave={(f) => saveEdit(card, f)} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <div className="mb-2 flex items-center gap-2 text-sm">
                    {card.source_number != null && <span className="font-semibold text-muted">Q{card.source_number}</span>}
                    {card.answer_status === 'suggested' ? <UnverifiedBadge /> : <span className="text-xs text-green-800">Confirmed</span>}
                  </div>
                  {situation && <SituationBlock text={situation.text} />}
                  <p className="mb-3 font-medium leading-snug">{card.type === 'mcq' ? card.stem : card.front}</p>

                  {card.type === 'mcq' ? (
                    <>
                      <ul className="mb-3 space-y-1 text-sm text-ink/80">
                        {card.choices!.map((ch, i) => (
                          <li key={i} className={i === card.correct_index ? 'font-bold' : ''}><span className="mr-1 font-semibold">{LETTERS[i]}.</span>{i === card.correct_index ? <span className="hl-green">{ch}</span> : ch}</li>
                        ))}
                      </ul>
                      <div className="flex flex-wrap gap-2">
                        {card.choices!.map((_, i) => (
                          <button
                            key={i}
                            aria-label={`Answer ${LETTERS[i]}`}
                            aria-pressed={i === card.correct_index}
                            onClick={() => pick(card, i)}
                            className={`min-h-[48px] min-w-[48px] rounded-sheet text-lg font-bold ${i === card.correct_index ? 'bg-accent font-bold text-ink border-2 border-ink' : 'bg-raised text-ink'}`}
                          >
                            {LETTERS[i]}
                          </button>
                        ))}
                        {card.answer_status === 'suggested' && (
                          <button aria-label="Confirm answer" onClick={() => pick(card, card.correct_index!)} className="hl-green min-h-[48px] rounded-sheet border-2 border-green-700 px-4 text-ink">
                            <Icon icon={Tick02Icon} size={22} />
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-ink/80">{card.back}</p>
                  )}

                  {card.rationale_stale ? (
                    rewriteStatus === 'failed' ? (
                      <p className="mt-3 flex items-center gap-2 text-xs text-amber-900">
                        Explanation may not match the answer
                        <button onClick={onRetryRewrite} className="min-h-tap px-2 underline">Retry</button>
                      </p>
                    ) : (
                      <p className="mt-3 text-xs text-muted">Updating explanation…</p>
                    )
                  ) : (
                    card.rationale && <p className="mt-3 text-sm text-muted">{card.rationale}</p>
                  )}

                  {mode === 'draft' && (
                    <div className="mt-3 flex gap-2">
                      <Button variant="ghost" onClick={() => setEditing(card.id)}>Edit</Button>
                      <Button variant="ghost" onClick={async () => { await deleteCard(card.id); setCards((cs) => cs.filter((c) => c.id !== card.id)); }}>Delete</Button>
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
