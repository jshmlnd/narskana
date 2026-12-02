import { Link } from 'react-router-dom';
import CountUp from '../../components/reactbits/CountUp';
import { Button } from '../../components/Button';
import { useReducedMotion } from '../../app/useReducedMotion';

export function SessionComplete({ deckId, reviewed }: { deckId: string; reviewed: number }) {
  const still = useReducedMotion();
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <p className="text-6xl font-extrabold text-accent" aria-label={`${reviewed} ${reviewed === 1 ? 'card' : 'cards'} reviewed`}>
        {still ? reviewed : <CountUp to={reviewed} duration={1} trigger="load" />}
      </p>
      <p className="mt-2 text-xl font-semibold">Session complete</p>
      <p className="mt-1 text-muted">{reviewed === 1 ? 'card reviewed' : 'cards reviewed'}. Come back when more are due.</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link to={`/decks/${deckId}`}><Button variant="ghost">Back to deck</Button></Link>
        <Link to={`/decks/${deckId}/quiz`}><Button>Take a quiz</Button></Link>
      </div>
    </div>
  );
}
