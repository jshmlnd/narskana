import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { clearUnlist, listReports, resolveReport, type AdminReport } from '../../data/admin';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const REASON: Record<string, string> = { copyright: 'Copyright', wrong_answers: 'Wrong answers', inappropriate: 'Inappropriate', other: 'Other' };

export function ReportsPanel() {
  const [reports, setReports] = useState<AdminReport[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unlisting, setUnlisting] = useState<AdminReport | null>(null);
  const load = useCallback(() => listReports().then(setReports).catch(() => setError("Couldn't load reports.")), []);
  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<void>) {
    setError(null);
    try { await fn(); await load(); } catch { setError('That action failed. Try again.'); }
  }

  if (!reports) return error ? <p className="text-pen">{error}</p> : <Spinner />;
  if (!reports.length) return <p className="py-8 text-center text-muted">No reports yet.</p>;

  return (
    <div>
      {error && <p className="mb-3 text-sm text-pen" role="alert">{error}</p>}
      <ul className="space-y-3">
        {reports.map((r) => (
          <li key={r.id} className={`rounded-sheet border p-4 ${r.status === 'open' ? 'border-2 border-ink bg-surface' : 'border-ink/50 bg-surface'}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Link to={`/decks/${r.deck_id}`} className="inline-flex min-h-tap items-center font-bold underline decoration-accent decoration-2">{r.deck_title}</Link>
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
                  <Button variant="danger" onClick={() => setUnlisting(r)}>Unlist deck</Button>
                </>
              )}
              {r.deck_unlisted && <Button variant="ghost" onClick={() => act(() => clearUnlist(r.deck_id))}>Allow public again</Button>}
            </div>
          </li>
        ))}
      </ul>
      {unlisting && (
        <ConfirmDialog title="Unlist this deck?" confirmLabel="Unlist deck" onConfirm={() => act(() => resolveReport(unlisting.id, 'unlist'))} onClose={() => setUnlisting(null)}>
          <span className="font-bold text-ink">{unlisting.deck_title}</span> becomes private, and the owner can't make it public again.
        </ConfirmDialog>
      )}
    </div>
  );
}
