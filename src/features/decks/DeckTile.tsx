import { Link } from 'react-router-dom';
import type { CardCounts, DeckRow } from '../../data/types';
import SpotlightCard from '../../components/reactbits/SpotlightCard';

type Props = { deck: Pick<DeckRow, 'id' | 'title' | 'subject' | 'draft'>; counts: CardCounts; owner?: string };

export function DeckTile({ deck, counts, owner }: Props) {
  return (
    <Link to={deck.draft ? `/decks/${deck.id}/review` : `/decks/${deck.id}`} className="block w-full min-h-tap rounded-2xl">
      <SpotlightCard spotlightColor="rgba(236, 72, 153, 0.25)" theme="dark" className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold leading-snug">{deck.title}</p>
        {deck.draft && <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">Draft — review</span>}
      </div>
      {deck.subject && <p className="mt-1 text-sm text-muted">{deck.subject}</p>}
      {owner && <p className="mt-1 text-sm text-muted">@{owner}</p>}
      <p className="mt-3 text-sm text-muted">{counts.card_count} cards · {counts.confirmed_count}/{counts.card_count} confirmed</p>
      </SpotlightCard>
    </Link>
  );
}
