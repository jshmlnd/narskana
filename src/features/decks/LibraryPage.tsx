import { PageTitle } from '../../components/PageTitle';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listMyDecks, type DeckWithCounts } from '../../data/decks';
import { Button, buttonClass } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { NewDeckDialog } from './NewDeckDialog';
import { DeckTile } from './DeckTile';
import { AnimatedRows } from '../../components/AnimatedRows';

export function LibraryPage() {
  const nav = useNavigate();
  const [decks, setDecks] = useState<DeckWithCounts[] | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => { listMyDecks().then(setDecks); }, []);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-center justify-between gap-3">
        <PageTitle text="Library" />
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setCreating(true)}>New deck</Button>
          <Link to="/upload" className={buttonClass('primary')}>Upload</Link>
        </div>
      </header>
      {!decks ? <Spinner /> : decks.length === 0 ? (
        <div className="rounded-sheet border border-dashed border-line p-10 text-center">
          <p className="text-lg font-medium">No decks yet</p>
          <p className="mt-1 text-muted">Upload your review center PDF and we'll turn it into a deck.</p>
          <Link to="/upload" className={buttonClass('primary', 'mt-4')}>Upload a reviewer</Link>
        </div>
      ) : (
        <AnimatedRows items={decks} render={(d) => <DeckTile deck={d} counts={d} />} />
      )}
      {creating && <NewDeckDialog onClose={() => setCreating(false)} onCreated={(d) => nav(`/decks/${d.id}`)} />}
    </div>
  );
}
