import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { PageTitle } from '../../components/PageTitle';
import { dueCounts } from '../../data/reviews';
import { cardCounts, deckTitles } from '../../data/decks';
import { buttonClass } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Spinner } from '../../components/Spinner';

type Row = { deck: { id: string; title: string }; due: number; fresh: number; unverified: number };

export function HomePage() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    // Includes other people's public decks she studies, not only her own.
    dueCounts().then(async (counts) => {
      const active = counts.filter((c) => c.due > 0 || c.new > 0);
      const ids = active.map((c) => c.deck_id);
      const [titles, totals] = await Promise.all([deckTitles(ids), cardCounts(ids).catch(() => ({}))]);
      setRows(
        active
          .filter((c) => titles[c.deck_id])
          .map((c) => {
            const t = (totals as Record<string, { card_count: number; confirmed_count: number }>)[c.deck_id];
            return { deck: { id: c.deck_id, title: titles[c.deck_id] }, due: c.due, fresh: c.new, unverified: t ? t.card_count - t.confirmed_count : 0 };
          })
          .sort((a, b) => b.due + b.fresh - (a.due + a.fresh)),
      );
    });
  }, []);

  const total = rows?.reduce((n, r) => n + r.due + r.fresh, 0) ?? 0;
  const next = rows?.[0];

  return (
    <div>
      <PageTitle text={rows?.length ? `Review today: ${total} ${total === 1 ? 'card' : 'cards'}` : 'Review today'} mark="today" />
      <p className="mt-1 font-mark text-sm text-muted">
        <span className="hl-yellow text-ink">yellow / unverified</span> = Nuro's guess, <span className="hl-green text-ink" >you verify if it's the correct answer.</span>
      </p>
      {!rows ? <Spinner /> : rows.length === 0 ? (
        <div className="mt-8 border-y border-dashed border-line py-10 text-center">
          <p className="text-lg font-bold">Nothing to review. Nice.</p>
          <p className="mt-1 text-muted">Upload a reviewer to start a new deck.</p>
          <Link to="/upload" className={buttonClass('primary', 'mt-5')}>Upload a reviewer</Link>
        </div>
      ) : (
        <>
          <ol className="mt-6 border-t-2 border-ink">
            {rows.map((r, i) => (
              <li key={r.deck.id} className="border-b border-line">
                <Link to={`/decks/${r.deck.id}/flashcards`} className={`flex min-h-[60px] items-center justify-between gap-4 py-3 ${i === 0 ? '' : 'text-ink/70 hover:text-ink'}`}>
                  <span className="min-w-0">
                    <span className="mr-2 font-mark text-muted">{i + 1}.</span>
                    <span className={i === 0 ? 'hl font-bold' : 'font-bold'}>{r.deck.title}</span>
                    {r.unverified > 0 && (
                      <span className="mt-1 block font-mark text-sm"><span className="hl-yellow text-ink">{r.unverified} unverified</span></span>
                    )}
                  </span>
                  <span className="shrink-0 text-right font-mark tabular">
                    <span className="block text-xl font-bold">{r.due + r.fresh}</span>
                    <span className="block text-xs text-muted">{r.due > 0 && `${r.due} due`}{r.due > 0 && r.fresh > 0 && ' · '}{r.fresh > 0 && `${r.fresh} new`}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          {next && (
            <Link to={`/decks/${next.deck.id}/flashcards`} className={buttonClass('ghost', 'mt-6 w-full text-base')}>
              Start {next.deck.title} <Icon icon={ArrowRight01Icon} size={20} />
            </Link>
          )}
        </>
      )}
    </div>
  );
}
