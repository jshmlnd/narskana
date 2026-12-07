import { useState } from 'react';
import { Button } from '../../components/Button';
import { createDeck } from '../../data/decks';
import type { DeckRow } from '../../data/types';

const field = 'w-full min-h-tap rounded-sheet border border-ink/50 bg-surface px-3 focus:border-ink focus:outline-none';

export function NewDeckDialog({ onCreated, onClose }: { onCreated(d: DeckRow): void; onClose(): void }) {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center" role="dialog" aria-modal aria-label="New deck">
      <form
        className="w-full max-w-md space-y-3 rounded-t-sheet border border-line bg-surface p-5 sm:rounded-sheet"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try { onCreated(await createDeck({ title, subject })); } finally { setBusy(false); }
        }}
      >
        <h2 className="text-lg font-semibold">New deck</h2>
        <input className={field} placeholder="Title, e.g. NP1 – Community Health" required value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <input className={field} placeholder="Subject (optional)" value={subject} onChange={(e) => setSubject(e.target.value)} />
        <div className="flex gap-2">
          <Button disabled={busy || !title.trim()}>Create</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
