import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clearUnlist, listReports, resolveReport, type AdminReport } from '../../data/admin';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';

const REASON: Record<string, string> = { copyright: 'Copyright', wrong_answers: 'Wrong answers', inappropriate: 'Inappropriate', other: 'Other' };

export function ReportsPanel() {
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => listReports().then(setReports).catch(() => setError("Couldn't load reports.")), []);
  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<void>) {
    setError(null);
    try { await fn(); await load(); } catch { setError('That action failed. Try again.'); }
  }

  if (!reports) return error ? <p className="text-red-400">{error}</p> : <Spinner />;
  if (!reports.length) return <p className="py-8 text-center text-muted">No reports yet.</p>;

  return (
    <div>
      {error && <p className="mb-3 text-sm text-red-400" role="alert">{error}</p>}
      <ul className="space-y-3">
        {reports.map((r) => (
          <li key={r.id} className={`rounded-2xl border p-4 ${r.status === 'open' ? 'border-amber-400/40 bg-surface' : 'border-line bg-bg'}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link to={`/decks/${r.deck_id}`} className="inline-flex min-h-tap items-center font-semibold text-accent">{r.deck_title}</Link>
              <span className="text-xs uppercase tracking-wide text-muted">{r.status}{r.deck_unlisted && ' · unlisted'}</span>
            </div>
            <p className="mt-1 text-sm text-muted">
              by @{r.deck_owner} · reported by @{r.reporter} · {new Date(r.created_at).toLocaleDateString()}
            </p>
            <p className="mt-2 text-sm"><span className="font-medium">{REASON[r.reason] ?? r.reason}</span>{r.note && ` — ${r.note}`}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {r.status === 'open' && (
                <>
                  <Button variant="ghost" onClick={() => act(() => resolveReport(r.id, 'dismiss'))}>Dismiss</Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      if (confirm(`Unlist "${r.deck_title}"? It becomes private and the owner can't make it public again.`)) act(() => resolveReport(r.id, 'unlist'));
                    }}
                  >
                    Unlist deck
                  </Button>
                </>
              )}
              {r.deck_unlisted && <Button variant="ghost" onClick={() => act(() => clearUnlist(r.deck_id))}>Allow public again</Button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
