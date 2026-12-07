import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { deleteDeck } from '../../data/decks';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { toast } from '../../components/Toaster';

/** Asks first, deletes the deck and its cards, then goes back to the library. */
export function DeleteDeckButton({ deckId, title }: { deckId: string; title: string }) {
  const nav = useNavigate();
  const [asking, setAsking] = useState(false);

  async function remove() {
    try {
      await deleteDeck(deckId);
      toast(`Deleted "${title}".`);
      nav('/decks');
    } catch {
      toast("Couldn't delete the deck. Try again.", 'error');
    }
  }

  return (
    <div className="mt-10 border-t border-line pt-4">
      <Button variant="danger" onClick={() => setAsking(true)}>Delete deck</Button>
      {asking && (
        <ConfirmDialog title="Delete this deck?" confirmLabel="Delete deck" onConfirm={remove} onClose={() => setAsking(false)}>
          <span className="font-bold text-ink">{title}</span> and all its cards, review history and Nuro chats will be gone. This can't be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
