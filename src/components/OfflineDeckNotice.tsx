import { Link } from 'react-router-dom';

export function OfflineDeckNotice({ deckId }: { deckId: string }) {
  return (
    <div className="py-16 text-center">
      <p className="text-lg font-medium">Open this deck once while online to study it offline.</p>
      <Link to={`/decks/${deckId}`} className="mt-4 inline-flex min-h-tap items-center font-bold underline decoration-accent decoration-2">Back to deck</Link>
    </div>
  );
}
