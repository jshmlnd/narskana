import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { listMyDecks, type DeckWithCounts } from '../../data/decks';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { NewDeckDialog } from './NewDeckDialog';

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
              <Link to={d.draft ? `/decks/${d.id}/review` : `/decks/${d.id}`} className="block min-h-tap rounded-2xl border border-line bg-surface p-4 hover:border-accent">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold leading-snug">{d.title}</p>
                  {d.draft && <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">Draft — review</span>}
                </div>
                {d.subject && <p className="mt-1 text-sm text-muted">{d.subject}</p>}
                <p className="mt-3 text-sm text-muted">{d.card_count} cards · {d.confirmed_count}/{d.card_count} confirmed</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {creating && <NewDeckDialog onClose={() => setCreating(false)} onCreated={(d) => nav(`/decks/${d.id}`)} />}
    </div>
  );
}
