import { Link } from 'react-router-dom';
import CountUp from '../../components/reactbits/CountUp';
import { Button, buttonClass } from '../../components/Button';
import { useReducedMotion } from '../../app/useReducedMotion';

export function SessionComplete({ deckId, reviewed }: { deckId: string; reviewed: number }) {
  const still = useReducedMotion();
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="font-mark text-6xl font-bold text-ink" aria-label={`${reviewed} ${reviewed === 1 ? 'card' : 'cards'} reviewed`}>
        <span className="hl swipe-in">{still ? reviewed : <CountUp to={reviewed} duration={1} trigger="load" />}</span>
      </p>
      <p className="mt-2 text-xl font-semibold">Session complete</p>
      <p className="mt-1 text-muted">{reviewed === 1 ? 'card reviewed' : 'cards reviewed'}. Come back when more are due.</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link to={`/decks/${deckId}`} className={buttonClass('ghost')}>Back to deck</Link>
        <Link to={`/decks/${deckId}/quiz`} className={buttonClass('primary')}>Take a quiz</Link>
      </div>
    </div>
  );
}
