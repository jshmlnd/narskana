import { get, keys, set } from 'idb-keyval';
import type { CardRow, SituationRow } from '../../data/types';
import type { SrsState } from '../srs';

export type DeckSnapshot = {
  deckId: string;
  savedAt: string;
  cards: CardRow[];
  situations: Record<string, SituationRow>;
  states: Record<string, { state: SrsState; due: string }>;
};

const key = (userId: string, deckId: string) => `deck:${userId}:${deckId}`;

export async function saveSnapshot(userId: string, s: DeckSnapshot): Promise<void> {
  await set(key(userId, s.deckId), s);
}

export async function loadSnapshot(userId: string, deckId: string): Promise<DeckSnapshot | null> {
  return (await get<DeckSnapshot>(key(userId, deckId))) ?? null;
}

/** Merges fresh data into the saved deck (creating it if needed). */
export async function updateSnapshot(userId: string, deckId: string, patch: Partial<Omit<DeckSnapshot, 'deckId'>>): Promise<DeckSnapshot> {
  const prev = (await loadSnapshot(userId, deckId)) ?? { deckId, savedAt: '', cards: [], situations: {}, states: {} };
  const next = { ...prev, ...patch, savedAt: new Date().toISOString() };
  await saveSnapshot(userId, next);
  return next;
}

/** The saved deck that contains this card, if any. */
export async function findSnapshotByCard(userId: string, cardId: string): Promise<DeckSnapshot | null> {
  const prefix = `deck:${userId}:`;
  for (const k of await keys()) {
    if (typeof k !== 'string' || !k.startsWith(prefix)) continue;
    const s = await get<DeckSnapshot>(k);
    if (s?.cards.some((c) => c.id === cardId)) return s;
  }
  return null;
}
