import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listMyDecks, type DeckWithCounts } from '../../data/decks';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { NewDeckDialog } from './NewDeckDialog';
import { DeckTile } from './DeckTile';

export function LibraryPage() {
  const nav = useNavigate();
  const [decks, setDecks] = useState<DeckWithCounts[] | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => { listMyDecks().then(setDecks); }, []);

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Library</h1>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={() => setCreating(true)}>New deck</Button>
          <Link to="/upload"><Button>Upload</Button></Link>
        </div>
      </header>
      {!decks ? <Spinner /> : decks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center">
          <p className="text-lg font-medium">No decks yet</p>
          <p className="mt-1 text-muted">Upload your review center PDF and we'll turn it into a deck.</p>
          <Link to="/upload"><Button className="mt-4">Upload a reviewer</Button></Link>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {decks.map((d) => (
            <li key={d.id}>
              <DeckTile deck={d} counts={d} />
            </li>
          ))}
        </ul>
      )}
      {creating && <NewDeckDialog onClose={() => setCreating(false)} onCreated={(d) => nav(`/decks/${d.id}`)} />}
    </div>
  );
}
