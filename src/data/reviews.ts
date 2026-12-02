import { supabase } from '../lib/supabase';
import { schedule, type Rating, type SrsState } from '../lib/srs';
import type { CardRow } from './types';

async function uid() {
  const { data } = await supabase.auth.getUser();
  return data.user!.id;
}

async function states(cardIds: string[]) {
  if (!cardIds.length) return [];
  const { data, error } = await supabase.from('review_states').select('card_id, due').eq('user_id', await uid()).in('card_id', cardIds);
  if (error) throw error;
  return data;
}

/** Due cards (oldest first), then up to newLimit never-studied cards in deck order. */
export async function getStudyQueue(deckId: string, now = new Date(), newLimit = 20): Promise<CardRow[]> {
  const { data: cards, error } = await supabase.from('cards').select('*').eq('deck_id', deckId).order('position');
  if (error) throw error;
  const byId = new Map(cards.map((c) => [c.id, c as CardRow]));
  const st = await states(cards.map((c) => c.id));
  const seen = new Set(st.map((s) => s.card_id));
  const due = st.filter((s) => new Date(s.due) <= now).sort((a, b) => a.due.localeCompare(b.due)).map((s) => byId.get(s.card_id)!);
  const fresh = (cards as CardRow[]).filter((c) => !seen.has(c.id)).slice(0, newLimit);
  return [...due, ...fresh];
}

export async function recordReview(cardId: string, rating: Rating, source: 'flashcards' | 'quiz', now = new Date()) {
  const user_id = await uid();
  const { data: prev, error } = await supabase.from('review_states').select('state').eq('user_id', user_id).eq('card_id', cardId).maybeSingle();
  if (error) throw error;
  const next = schedule((prev?.state as SrsState | undefined) ?? null, rating, now);
  const up = await supabase.from('review_states').upsert({ user_id, card_id: cardId, state: next.state, due: next.due.toISOString() });
  if (up.error) throw up.error;
  const log = await supabase.from('review_logs').insert({ user_id, card_id: cardId, rating, source, reviewed_at: now.toISOString() });
  if (log.error) throw log.error;
}

export async function resetReview(cardId: string) {
  const { error } = await supabase.from('review_states').delete().eq('user_id', await uid()).eq('card_id', cardId);
  if (error) throw error;
}

/** Latest rating per card for the caller. */
export async function lastRatings(deckId: string): Promise<Record<string, Rating>> {
  const { data: cards } = await supabase.from('cards').select('id').eq('deck_id', deckId);
  const ids = (cards ?? []).map((c) => c.id);
  if (!ids.length) return {};
  const { data, error } = await supabase.from('review_logs').select('card_id, rating, reviewed_at').eq('user_id', await uid()).in('card_id', ids).order('reviewed_at', { ascending: false });
  if (error) throw error;
  const out: Record<string, Rating> = {};
  for (const r of data) out[r.card_id] ??= r.rating as Rating;
  return out;
}

export async function dueCardIds(deckId: string, now = new Date()): Promise<Set<string>> {
  const { data: cards } = await supabase.from('cards').select('id').eq('deck_id', deckId);
  const st = await states((cards ?? []).map((c) => c.id));
  return new Set(st.filter((s) => new Date(s.due) <= now).map((s) => s.card_id));
}

export async function dueCounts(now = new Date()): Promise<{ deck_id: string; due: number; new: number }[]> {
  const { data, error } = await supabase.rpc('due_counts', { p_now: now.toISOString() });
  if (error) throw error;
  return data;
}
