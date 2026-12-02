import { useState } from 'react';
import { Button } from '../../components/Button';

export function ShareButton({ deckId, title }: { deckId: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const url = `${location.origin}/decks/${deckId}`;

  async function share() {
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {}); // dismissing the share sheet is fine
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return <Button variant="ghost" onClick={share}>{copied ? 'Link copied' : 'Share'}</Button>;
}
