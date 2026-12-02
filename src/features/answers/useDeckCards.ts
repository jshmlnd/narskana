import { useCallback, useEffect, useState } from 'react';
import { getDeck } from '../../data/decks';
import { listCards } from '../../data/cards';
import type { CardRow, DeckRow, SituationRow } from '../../data/types';

export function useDeckCards(deckId: string) {
  const [deck, setDeck] = useState<DeckRow | null | undefined>(undefined);
  const [cards, setCards] = useState<CardRow[]>([]);
  const [situations, setSituations] = useState<Record<string, SituationRow>>({});
  const reload = useCallback(async () => {
    const [d, c] = await Promise.all([getDeck(deckId), listCards(deckId)]);
    setDeck(d);
    setCards(c.cards);
    setSituations(c.situations);
  }, [deckId]);
  useEffect(() => { reload(); }, [reload]);
  return { deck, cards, situations, reload };
}
