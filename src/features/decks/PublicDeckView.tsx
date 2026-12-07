import { RollingNumber } from '../../components/RollingNumber';
import { PageTitle } from '../../components/PageTitle';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { importDeck } from '../../data/decks';
import type { CardCounts, CardRow, DeckRow, OwnerSummary, SituationRow } from '../../data/types';
import { Button, buttonClass } from '../../components/Button';
import { UnverifiedBadge } from '../../components/UnverifiedBadge';
import { ReportDialog } from './ReportDialog';
import { DeckLike } from './DeckLike';
import { TutorPanel } from '../tutor/TutorPanel';

type Props = {
  deck: DeckRow;
  owner: OwnerSummary;
  counts: CardCounts;
  cards: CardRow[];
  situations: Record<string, SituationRow>;
};

export function PublicDeckView({ deck, owner, counts, cards }: Props) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reporting, setReporting] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);

  async function doImport() {
    setBusy(true);
    setError(null);
    try {
      const id = await importDeck(deck.id);
      nav(`/decks/${id}`, { state: { imported: true } });
    } catch {
      setError("Couldn't import this deck. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-4">
        <div className="flex items-start justify-between gap-3">
          <PageTitle text={deck.title} />
          <DeckLike deckId={deck.id} isOwner={false} />
        </div>
        <p className="text-muted">
          by <Link to={`/u/${owner.username}`} className="font-bold underline decoration-accent decoration-2">@{owner.username}</Link>
          {' · '}{counts.card_count} cards · <RollingNumber value={counts.confirmed_count} after={`/${counts.card_count} confirmed`} />
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {!cards.length ? <Button disabled>Flashcards</Button> : <Link to={`/decks/${deck.id}/flashcards`} className={buttonClass('primary')}>Flashcards</Link>}
          {!cards.length ? <Button variant="ghost" disabled>Quiz</Button> : <Link to={`/decks/${deck.id}/quiz`} className={buttonClass('ghost')}>Quiz</Link>}
          <Button variant="ghost" onClick={doImport} disabled={busy}>{busy ? 'Importing…' : 'Import'}</Button>
          <Button variant="ghost" onClick={() => setTutorOpen(true)} disabled={!cards.length}>Ask Nuro</Button>
          <Button variant="ghost" onClick={() => setReporting(true)}>Report</Button>
        </div>
        {error && <p className="mt-2 text-sm text-pen" role="alert">{error}</p>}
        <p className="mt-3 text-xs text-muted">Import makes your own copy you can edit and check. Studying here keeps your own schedule.</p>
      </header>

      <ul className="space-y-2">
        {cards.map((c) => (
          <li key={c.id} className="rounded-sheet border border-line bg-surface p-3">
            <p className="line-clamp-2">
              {c.source_number != null && <span className="mr-1 text-muted">{c.source_number}.</span>}
              {c.type === 'mcq' ? c.stem : c.front}
            </p>
            {c.answer_status === 'suggested' && <div className="mt-1"><UnverifiedBadge /></div>}
          </li>
        ))}
      </ul>

      {tutorOpen && <TutorPanel deckId={deck.id} deckTitle={deck.title} onClose={() => setTutorOpen(false)} />}
      {reporting && <ReportDialog deckId={deck.id} onClose={() => setReporting(false)} />}
    </div>
  );
}
