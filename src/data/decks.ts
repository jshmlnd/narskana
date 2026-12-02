import { supabase } from '../lib/supabase';
import type { DeckRow } from './types';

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
