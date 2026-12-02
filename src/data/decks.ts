import { supabase } from '../lib/supabase';
import { ApiError } from './api';
import { likePattern } from '../lib/likePattern';
import type { CardCounts, DeckRow, OwnerSummary, Visibility } from './types';

export type DeckWithCounts = DeckRow & { card_count: number; confirmed_count: number };

async function uid() {
  const { data } = await supabase.auth.getUser();
  return data.user!.id;
}

export async function listMyDecks(): Promise<DeckWithCounts[]> {
  const { data: decks, error } = await supabase.from('decks').select('*').eq('owner_id', await uid()).order('updated_at', { ascending: false });
  if (error) throw error;
  if (!decks.length) return [];
  const { data: cards, error: e2 } = await supabase.from('cards').select('deck_id, answer_status').in('deck_id', decks.map((d) => d.id));
  if (e2) throw e2;
  return decks.map((d) => {
    const mine = cards.filter((c) => c.deck_id === d.id);
    return { ...d, card_count: mine.length, confirmed_count: mine.filter((c) => c.answer_status === 'confirmed').length };
  });
}

export async function getDeck(id: string): Promise<DeckRow | null> {
  const { data, error } = await supabase.from('decks').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function createDeck(input: { title: string; subject?: string }): Promise<DeckRow> {
  const { data, error } = await supabase
    .from('decks')
    .insert({ owner_id: await uid(), title: input.title.trim(), subject: input.subject?.trim() || null, source: 'manual' })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateDeck(id: string, patch: Partial<Pick<DeckRow, 'title' | 'description' | 'subject'>>) {
  const { error } = await supabase.from('decks').update(patch).eq('id', id);
  if (error) throw error;
}

export async function deleteDeck(id: string) {
  const { error } = await supabase.from('decks').delete().eq('id', id);
  if (error) throw error;
}

export async function finishDraft(id: string) {
  const { error } = await supabase.from('decks').update({ draft: false }).eq('id', id);
  if (error) throw error;
}

export async function setVisibility(id: string, visibility: Visibility): Promise<void> {
  const { error } = await supabase.from('decks').update({ visibility }).eq('id', id);
  if (error?.code === '23514') throw new ApiError(0, 'not_allowed'); // draft or unlisted by admin
  if (error) throw error;
}

export async function importDeck(id: string): Promise<string> {
  const { data, error } = await supabase.rpc('import_deck', { p_deck: id });
  if (error) throw error;
  return data as string;
}

export async function cardCounts(ids: string[]): Promise<Record<string, CardCounts>> {
  if (!ids.length) return {};
  const { data, error } = await supabase.from('deck_card_counts').select('deck_id, card_count, confirmed_count').in('deck_id', ids);
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.deck_id, { card_count: r.card_count, confirmed_count: r.confirmed_count }]));
}

/** The deck with its owner and counts, or null when the caller can't see it (private, unlisted or missing). */
export async function getDeckView(id: string): Promise<{ deck: DeckRow; owner: OwnerSummary; counts: CardCounts } | null> {
  const { data, error } = await supabase
    .from('decks')
    .select('*, owner:profiles!decks_owner_id_fkey(id, username, display_name, avatar_url)')
    .eq('id', id)
    .maybeSingle();
  if (error?.code === '22P02') return null; // not a uuid
  if (error) throw error;
  if (!data) return null;
  const { owner, ...deck } = data as DeckRow & { owner: OwnerSummary };
  const counts = (await cardCounts([id]))[id] ?? { card_count: 0, confirmed_count: 0 };
  return { deck, owner, counts };
}

export async function listPublicDecks(ownerId: string): Promise<DeckWithCounts[]> {
  const { data, error } = await supabase.from('decks').select('*').eq('owner_id', ownerId).eq('visibility', 'public').order('updated_at', { ascending: false });
  if (error) throw error;
  const counts = await cardCounts(data.map((d) => d.id));
  return data.map((d) => ({ ...d, ...(counts[d.id] ?? { card_count: 0, confirmed_count: 0 }) }));
}

export type PublicDeckHit = DeckWithCounts & { owner: Pick<OwnerSummary, 'username'> };

/** Public decks whose title matches q (newest first); the 20 newest when q is empty. */
export async function searchPublicDecks(q: string): Promise<PublicDeckHit[]> {
  const { data, error } = await supabase
    .from('decks')
    .select('*, owner:profiles!decks_owner_id_fkey(username)')
    .eq('visibility', 'public')
    .ilike('title', likePattern(q))
    .order('updated_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  const counts = await cardCounts(data.map((d) => d.id));
  return (data as (DeckRow & { owner: { username: string } })[]).map((d) => ({ ...d, ...(counts[d.id] ?? { card_count: 0, confirmed_count: 0 }) }));
}

/** Titles for the given decks the caller can see (private/unlisted ones simply don't come back). */
export async function deckTitles(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  const { data, error } = await supabase.from('decks').select('id, title').in('id', ids);
  if (error) throw error;
  return Object.fromEntries(data.map((d) => [d.id, d.title]));
}
