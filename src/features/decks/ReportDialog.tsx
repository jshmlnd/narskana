import { useState } from 'react';
import { reportDeck, type ReportReason } from '../../data/reports';
import { Button } from '../../components/Button';

const REASONS: { value: ReportReason; label: string }[] = [
  { value: 'copyright', label: 'Copyright (review center material)' },
  { value: 'wrong_answers', label: 'Wrong answers' },
  { value: 'inappropriate', label: 'Inappropriate' },
  { value: 'other', label: 'Other' },
];
const MAX_NOTE = 500;

export function ReportDialog({ deckId, onClose }: { deckId: string; onClose(): void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [result, setResult] = useState<'sent' | 'already_reported' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    if (!reason) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await reportDeck(deckId, reason, note));
    } catch {
      setError("Couldn't send the report. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" role="dialog" aria-modal aria-label="Report deck">
      <div className="w-full max-w-md space-y-4 rounded-t-sheet border border-line bg-surface p-5 sm:rounded-sheet">
        <h2 className="text-lg font-semibold">Report this deck</h2>
        {result ? (
          <>
            <p>{result === 'sent' ? "Thanks — we'll take a look." : "You've already reported this deck."}</p>
            <Button onClick={onClose}>Close</Button>
          </>
        ) : (
          <>
            <fieldset className="space-y-1">
              <legend className="mb-1 text-sm text-muted">What's wrong?</legend>
              {REASONS.map((r) => (
                <label key={r.value} className="flex min-h-tap items-center gap-3">
                  <input type="radio" name="reason" className="h-5 w-5 accent-accent" checked={reason === r.value} onChange={() => setReason(r.value)} />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <label className="block space-y-1">
              <span className="text-sm text-muted">Details (optional)</span>
              <textarea
                className="w-full rounded-sheet border border-ink/50 bg-surface px-3 py-2 focus:border-ink focus:outline-none"
                rows={3}
                maxLength={MAX_NOTE}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <span className="block text-right text-xs text-muted">{note.length}/{MAX_NOTE}</span>
            </label>
            {error && <p className="text-sm text-pen" role="alert">{error}</p>}
            <div className="flex gap-2">
              <Button disabled={!reason || busy} onClick={send}>Send</Button>
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
