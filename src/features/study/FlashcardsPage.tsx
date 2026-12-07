import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getStudyQueue, recordReview } from '../../data/reviews';
import { listCards } from '../../data/cards';
import type { CardRow, SituationRow } from '../../data/types';
import type { Rating } from '../../lib/srs';
import { McqView, AnswerNotes } from '../../components/McqView';
import { Spinner } from '../../components/Spinner';
import { SessionComplete } from './SessionComplete';
import Stack from '../../components/reactbits/Stack';
import { TutorPanel } from '../tutor/TutorPanel';
import { getDeck } from '../../data/decks';
import { OfflineDeckNotice } from '../../components/OfflineDeckNotice';

const RATINGS: { rating: Rating; label: string; cls: string }[] = [
  { rating: 1, label: 'Again', cls: 'bg-red-500/15 text-red-300' },
  { rating: 2, label: 'Hard', cls: 'bg-amber-500/15 text-amber-300' },
  { rating: 3, label: 'Good', cls: 'bg-accent-soft text-accent' },
  { rating: 4, label: 'Easy', cls: 'bg-emerald-500/15 text-emerald-300' },
];
const SWIPE_PX = 80;

export function FlashcardsPage() {
  const { id } = useParams() as { id: string };
  const [queue, setQueue] = useState<CardRow[] | null>(null);
  const [situations, setSituations] = useState<Record<string, SituationRow>>({});
  const [index, setIndex] = useState(0);
  const [reviewed, setReviewed] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [stackEpoch, setStackEpoch] = useState(0);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [noOfflineCopy, setNoOfflineCopy] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const swipeStart = useRef<number | null>(null);

  useEffect(() => {
    Promise.all([getStudyQueue(id), listCards(id)])
      .then(([q, c]) => { setQueue(q); setSituations(c.situations); })
      .catch((e) => { if (e?.code === 'offline_no_snapshot') setNoOfflineCopy(true); else throw e; });
    getDeck(id).then((d) => setDeckTitle(d?.title ?? '')).catch(() => {});
  }, [id]);

  const card = queue?.[index];

  async function rate(rating: Rating) {
    if (!card) return;
    setError(null);
    try {
      await recordReview(card.id, rating, 'flashcards');
      if (rating === 1) setQueue((q) => [...q!, card]); // relearn before the session ends
      setReviewed((n) => n + 1);
      setFlipped(false);
      setPicked(null);
      setIndex((i) => i + 1);
    } catch {
      setError("Couldn't save that review. Check your connection and try again.");
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' && !flipped) { e.preventDefault(); setFlipped(true); }
      else if (flipped && ['1', '2', '3', '4'].includes(e.key)) rate(Number(e.key) as Rating);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (noOfflineCopy) return <OfflineDeckNotice deckId={id} />;
  if (!queue) return <Spinner />;
  if (!queue.length) {
    return (
      <div className="py-16 text-center">
        <p className="text-xl font-semibold">Nothing due right now</p>
        <p className="mt-1 text-muted">You're all caught up on this deck.</p>
        <Link to={`/decks/${id}`} className="mt-4 inline-block text-accent">Back to deck</Link>
      </div>
    );
  }
  if (!card) return <SessionComplete deckId={id} reviewed={reviewed} />;

  const situation = card.situation_id ? situations[card.situation_id] ?? null : null;

  return (
    <div className="mx-auto flex min-h-[calc(100vh-8rem)] max-w-2xl flex-col">
      <div className="mb-3 flex items-center justify-between text-sm text-muted">
        <Link to={`/decks/${id}`} className="inline-flex min-h-tap items-center pr-3">← Deck</Link>
        <span>{index + 1} / {queue.length}</span>
      </div>

      {/* React Bits Stack: the current card on top, the next ones peeking behind. Its own drag springs back;
          the swipe handler here decides Good/Again. Remounted per card so the top is always the current one. */}
      <div
        className="relative mt-12 h-[min(58vh,540px)] touch-pan-y select-none"
        onPointerDown={(e) => { if (flipped) swipeStart.current = e.clientX; }}
        onPointerUp={(e) => {
          if (swipeStart.current === null) return;
          const dx = e.clientX - swipeStart.current;
          swipeStart.current = null;
          if (dx > SWIPE_PX) rate(3);
          else if (dx < -SWIPE_PX) rate(1);
        }}
      >
        <Stack
          key={`${card.id}-${index}-${stackEpoch}`}
          // A flick or Space/arrow on the focused stack reorders it; rebuild so the current card stays on top.
          onChange={(top) => { if (top !== 0) setStackEpoch((n) => n + 1); }}
          layout="deck"
          visible={3}
          depth={0.7}
          spread={0.7}
          tilt={12}
          threshold={100000}
          radius={16}
          style={{ width: '100%', height: '100%' }}
          cards={[
            <div key="face" className="h-full w-full overflow-y-auto rounded-2xl border border-line bg-surface p-5 sm:p-8">
              {card.type === 'mcq' ? (
                <>
                  {flipped && picked !== null && (
                    <p className={`mb-3 font-semibold ${picked === card.correct_index ? 'text-emerald-300' : 'text-red-300'}`} role="status">
                      {picked === card.correct_index ? 'Correct' : 'Incorrect'}
                    </p>
                  )}
                  <McqView
                    card={card}
                    situation={situation}
                    showAnswer={flipped}
                    picked={picked}
                    onPick={(i) => { setPicked(i); setFlipped(true); }}
                  />
                </>
              ) : (
                <div>
                  <p className="text-lg font-medium">{card.front}</p>
                  {flipped && (
                    <>
                      <hr className="my-4 border-line" />
                      <p className="text-lg">{card.back}</p>
                      <AnswerNotes card={card} />
                    </>
                  )}
                </div>
              )}
            </div>,
            ...queue.slice(index + 1, index + 3).map((next) => (
              <div key={next.id} aria-hidden className="flex h-full w-full items-center justify-center rounded-2xl border border-line bg-raised">
                <span className="text-2xl font-extrabold text-accent/40">NarsKaNa</span>
              </div>
            )),
          ]}
        />
      </div>

      {error && <p className="mt-3 text-sm text-red-400" role="alert">{error}</p>}

      <div className="sticky bottom-24 z-10 mt-4">
        {flipped ? (
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <button key={r.rating} onClick={() => rate(r.rating)} className={`min-h-[52px] rounded-xl font-semibold ${r.cls}`}>
                {r.label}
              </button>
            ))}
          </div>
        ) : (
          <button onClick={() => setFlipped(true)} className="min-h-[52px] w-full rounded-xl bg-accent font-semibold text-white">
            Show answer
          </button>
        )}
        {flipped && (
          <div className="mt-2 flex items-center justify-between text-xs text-muted">
            <span>Swipe right for Good, left for Again</span>
            <button className="min-h-tap px-2 text-accent" onClick={() => setTutorOpen(true)}>Ask about this card</button>
          </div>
        )}
        {tutorOpen && <TutorPanel deckId={id} deckTitle={deckTitle} cardId={card.id} cardStem={card.type === 'mcq' ? card.stem : card.front} onClose={() => setTutorOpen(false)} />}
      </div>
    </div>
  );
}
