import { Link } from 'react-router-dom';
import type { CardCounts, DeckRow } from '../../data/types';

type Props = { deck: Pick<DeckRow, 'id' | 'title' | 'subject' | 'draft'>; counts: CardCounts; owner?: string };

/** A deck as a handout sheet: title, source, and how much of it is confirmed (green) versus still the AI's guess. */
export function DeckTile({ deck, counts, owner }: Props) {
  const unverified = counts.card_count - counts.confirmed_count;
  return (
    <Link to={deck.draft ? `/decks/${deck.id}/review` : `/decks/${deck.id}`} className="sheet block w-full min-h-tap p-4 transition-colors hover:border-ink/60">
      <div className="flex items-start justify-between gap-3">
        <p className="font-bold leading-snug">{deck.title}</p>
        {deck.draft && <span className="hl shrink-0 font-mark text-xs font-bold uppercase">Draft · review</span>}
      </div>
      {(deck.subject || owner) && <p className="mt-1 text-sm text-muted">{[deck.subject, owner && `@${owner}`].filter(Boolean).join(' · ')}</p>}
      <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 font-mark text-sm tabular">
        <span>{counts.card_count} cards</span>
        <span className="hl-green">{counts.confirmed_count} confirmed</span>
        {unverified > 0 && <span className="hl-yellow">{unverified} unverified</span>}
      </p>
    </Link>
  );
}
