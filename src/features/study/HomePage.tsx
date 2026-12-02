import { PageTitle } from '../../components/PageTitle';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dueCounts } from '../../data/reviews';
import { deckTitles } from '../../data/decks';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';

type Row = { deck: { id: string; title: string }; due: number; fresh: number };

export function HomePage() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    // Includes other people's public decks she studies, not only her own.
    dueCounts().then(async (counts) => {
      const active = counts.filter((c) => c.due > 0 || c.new > 0);
      const titles = await deckTitles(active.map((c) => c.deck_id));
      setRows(
        active
          .filter((c) => titles[c.deck_id])
          .map((c) => ({ deck: { id: c.deck_id, title: titles[c.deck_id] }, due: c.due, fresh: c.new }))
          .sort((a, b) => b.due - a.due),
      );
    });
  }, []);

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle text="Due today" className="mb-1" />
      <p className="mb-6 text-muted">A little every day beats cramming.</p>
      {!rows ? <Spinner /> : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center">
          <p className="text-lg font-medium">Nothing due</p>
          <p className="mt-1 text-muted">Upload a reviewer to start a new deck.</p>
          <Link to="/upload"><Button className="mt-4">Upload a reviewer</Button></Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.deck.id}>
              <Link to={`/decks/${r.deck.id}/flashcards`} className="flex min-h-tap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-accent">
                <span className="font-medium">{r.deck.title}</span>
                <span className="shrink-0 text-sm">
                  {r.due > 0 && <span className="mr-3 text-accent">{r.due} due</span>}
                  {r.fresh > 0 && <span className="text-muted">{r.fresh} new</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
