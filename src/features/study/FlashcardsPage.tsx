import { BackLink } from '../../components/BackLink';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getStudyQueue, recordReview } from '../../data/reviews';
import { listCards } from '../../data/cards';
import type { CardRow, SituationRow } from '../../data/types';
import type { Rating } from '../../lib/srs';
import { McqView, AnswerNotes } from '../../components/McqView';
import { Spinner } from '../../components/Spinner';
import { buttonClass } from '../../components/Button';
import { SessionComplete } from './SessionComplete';
import Stack from '../../components/reactbits/Stack';
import { TutorPanel } from '../tutor/TutorPanel';
import { getDeck } from '../../data/decks';
import { OfflineDeckNotice } from '../../components/OfflineDeckNotice';
import { useMediaQuery, WIDE } from '../../app/useMediaQuery';

const RATINGS: { rating: Rating; label: string; cls: string }[] = [
  { rating: 1, label: 'Again', cls: 'border-2 border-pen bg-surface text-pen' },
  { rating: 2, label: 'Hard', cls: 'border-2 border-ink bg-surface text-ink' },
  { rating: 3, label: 'Good', cls: 'border-2 border-ink bg-accent text-ink' },
  { rating: 4, label: 'Easy', cls: 'border-2 border-ink bg-surface text-ink' },
];
const SWIPE_PX = 80;
const DOCK_KEY = 'narskana:nuro-docked';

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
  const wide = useMediaQuery(WIDE);
  const [dockOpen, setDockOpen] = useState(() => localStorage.getItem(DOCK_KEY) !== '0'); // open unless the user hid it
  const [noOfflineCopy, setNoOfflineCopy] = useState(false);
  const [deckTitle, setDeckTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const swipeStart = useRef<number | null>(null);
  const face = useRef<HTMLDivElement>(null);
  // The card grows to fit its content (no scroll inside it); the page scrolls instead when it's tall.
  const [fit, setFit] = useState(0);
  useEffect(() => {
    const el = face.current;
    const body = el?.firstElementChild;
    if (!el || !body || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const cs = getComputedStyle(el);
      setFit((body as HTMLElement).offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + el.offsetHeight - el.clientHeight);
    });
    ro.observe(body);
    return () => ro.disconnect();
  });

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
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return; // typing to Nuro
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
        <Link to={`/decks/${id}`} className="mt-4 inline-flex min-h-tap items-center font-bold underline decoration-accent decoration-2">Back to deck</Link>
      </div>
    );
  }
  if (!card) return <SessionComplete deckId={id} reviewed={reviewed} />;

  const situation = card.situation_id ? situations[card.situation_id] ?? null : null;

  const cardStem = card.type === 'mcq' ? card.stem : card.front;
  const toggleDock = (open: boolean) => { setDockOpen(open); localStorage.setItem(DOCK_KEY, open ? '1' : '0'); };

  return (
    // Wide screens: break out of the 768px main column so Nuro fits beside the card.
    <div className={wide ? `relative left-1/2 grid w-[min(1120px,calc(100vw-2rem))] -translate-x-1/2 items-start gap-6 ${dockOpen ? 'grid-cols-[minmax(0,1fr)_380px]' : 'grid-cols-[minmax(0,1fr)_auto]'}` : ''}>
    <div className="mx-auto flex w-full min-h-[calc(100vh-8rem)] max-w-2xl flex-col">
      <div className="mb-3 flex items-center justify-between text-sm text-muted">
        <BackLink to={`/decks/${id}`}>Deck</BackLink>
        <span>{index + 1} / {queue.length}</span>
      </div>

      {/* React Bits Stack: the current card on top, the next ones peeking behind. Its own drag springs back;
          the swipe handler here decides Good/Again. Remounted per card so the top is always the current one. */}
      <div
        className="relative mt-6 h-[clamp(260px,calc(100dvh-26rem),540px)] sm:mt-12 touch-pan-y select-none"
        style={fit ? { height: `max(clamp(260px, calc(100dvh - 26rem), 540px), ${fit}px)` } : undefined}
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
          tilt={0}
          threshold={100000}
          radius={4}
          style={{ width: '100%', height: '100%' }}
          cards={[
            <div key="face" ref={face} className="sheet h-full w-full overflow-hidden p-5 sm:p-8">
              <div>
              {card.type === 'mcq' ? (
                <>
                  {flipped && picked !== null && (
                    <p className={`mb-3 font-mark font-bold ${picked === card.correct_index ? 'text-green-800' : 'text-pen'}`} role="status">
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
              </div>
            </div>,
            ...queue.slice(index + 1, index + 3).map((next) => (
              <div key={next.id} aria-hidden className="flex h-full w-full items-center justify-center rounded-sheet border border-line bg-surface shadow-sheet">
                <span className="font-mark text-sm text-muted">next card</span>
              </div>
            )),
          ]}
        />
      </div>

      {error && <p className="mt-3 text-sm text-pen" role="alert">{error}</p>}

      <div className="mt-4">
        {flipped ? (
          <div className="grid grid-cols-4 gap-2">
            {RATINGS.map((r) => (
              <button key={r.rating} onClick={() => rate(r.rating)} className={`min-h-[52px] rounded-sheet font-mark font-bold ${r.cls}`}>
                {r.label}
              </button>
            ))}
          </div>
        ) : (
          <button onClick={() => setFlipped(true)} className={buttonClass('primary', 'min-h-[52px] w-full')}>
            Show answer
          </button>
        )}
        {flipped && (
          <div className="mt-2 flex items-center justify-between text-xs text-muted">
            <span>Swipe right for Good, left for Again</span>
            <button className="min-h-tap px-2 font-bold text-ink underline decoration-accent decoration-2" onClick={() => (wide ? toggleDock(true) : setTutorOpen(true))}>Ask about this card</button>
          </div>
        )}
        {tutorOpen && !wide && <TutorPanel deckId={id} deckTitle={deckTitle} cardId={card.id} cardStem={cardStem} onClose={() => setTutorOpen(false)} />}
      </div>
    </div>
    {wide && (dockOpen ? (
      <TutorPanel docked deckId={id} deckTitle={deckTitle} cardId={card.id} cardStem={cardStem} onClose={() => toggleDock(false)} />
    ) : (
      <button
        onClick={() => toggleDock(true)}
        className="sheet sticky top-20 flex min-h-[140px] w-12 flex-col items-center justify-center gap-2 font-mark text-sm font-bold text-ink hover:border-ink"
        aria-label="Ask Nuro"
      >
        <span className="hl [writing-mode:vertical-rl]">Ask Nuro</span>
      </button>
    ))}
    </div>
  );
}
