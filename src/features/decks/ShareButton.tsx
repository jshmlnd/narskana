import { Button } from '../../components/Button';
import { toast } from '../../components/Toaster';

export function ShareButton({ deckId, title }: { deckId: string; title: string }) {
  const url = `${location.origin}/decks/${deckId}`;

  async function share() {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {}); // dismissing the share sheet is fine
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied. Paste it anywhere to share this deck.');
    } catch {
      toast("Couldn't copy the link.", 'error');
    }
  }

  return <Button variant="ghost" onClick={share}>Share</Button>;
}
