import { useState } from 'react';
import { setVisibility } from '../../data/decks';
import type { DeckRow, Visibility } from '../../data/types';
import { Button } from '../../components/Button';

export const COPYRIGHT_WARNING =
  "This deck may contain your review center's copyrighted material. Only make it public if you have the right to share it.";

export function VisibilityControl({ deck, onChange }: { deck: DeckRow; onChange(deck: DeckRow): void }) {
  const [confirming, setConfirming] = useState(false);
  const [ticked, setTicked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const blocked = deck.unlisted_by_admin ? 'Unlisted by admin' : deck.draft ? 'Finish reviewing this deck first' : null;

  async function apply(v: Visibility) {
    setError(null);
    try {
      await setVisibility(deck.id, v);
      setConfirming(false);
      setTicked(false);
      onChange({ ...deck, visibility: v });
    } catch {
      setError("Couldn't change that. Try again.");
    }
  }

  function choose(v: Visibility) {
    if (v === deck.visibility) return;
    if (v === 'public' && deck.source !== 'manual') return setConfirming(true);
    apply(v);
  }

  const seg = (v: Visibility, label: string) => (
    <button
      key={v}
      type="button"
      aria-pressed={deck.visibility === v}
      disabled={v === 'public' && !!blocked}
      onClick={() => choose(v)}
      className={`min-h-tap flex-1 rounded-sheet px-4 text-sm font-medium disabled:opacity-40 ${deck.visibility === v ? 'bg-accent font-bold text-ink border-2 border-ink' : 'text-muted'}`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="inline-flex w-full max-w-xs rounded-sheet bg-raised p-1">
        {seg('private', 'Private')}
        {seg('public', 'Public')}
      </div>
      {blocked && <p className="mt-1 text-xs text-amber-900">{blocked}</p>}
      {error && <p className="mt-1 text-xs text-pen" role="alert">{error}</p>}

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" role="dialog" aria-modal aria-label="Make deck public">
          <div className="w-full max-w-md space-y-4 rounded-t-sheet border border-line bg-surface p-5 sm:rounded-sheet">
            <h2 className="text-lg font-semibold">Make this deck public?</h2>
            <p className="text-sm text-ink/80">{COPYRIGHT_WARNING}</p>
            <label className="flex min-h-tap items-center gap-3 text-sm">
              <input type="checkbox" className="h-6 w-6 accent-accent" checked={ticked} onChange={(e) => setTicked(e.target.checked)} />
              I have the right to share this deck.
            </label>
            <div className="flex gap-2">
              <Button disabled={!ticked} onClick={() => apply('public')}>Make public</Button>
              <Button variant="ghost" onClick={() => { setConfirming(false); setTicked(false); }}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
