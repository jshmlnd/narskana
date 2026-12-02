import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { importDeck } from '../../data/decks';
import { Button } from '../../components/Button';

/** Shown when someone opens check/review on a deck they don't own. */
export function NotOwner({ deckId }: { deckId: string }) {
  const nav = useNavigate();
  const [busy, setBusy] = useState(false);
  return (
    <div className="py-16 text-center">
      <p className="text-lg font-medium">Import this deck to check its answers.</p>
      <Button className="mt-4" disabled={busy} onClick={async () => { setBusy(true); nav(`/decks/${await importDeck(deckId)}`, { state: { imported: true } }); }}>
        Import
      </Button>
    </div>
  );
}
