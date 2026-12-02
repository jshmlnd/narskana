import { supabase } from '../lib/supabase';
import { schedule, type Rating, type SrsState } from '../lib/srs';
import { findSnapshotByCard, loadSnapshot, saveSnapshot, updateSnapshot, type DeckSnapshot } from '../lib/offline/store';
import { enqueue, flush } from '../lib/offline/queue';
import { ApiError } from './api';
import { currentUserId, isNetworkError } from './session';
import type { CardRow } from './types';

type StateRow = { card_id: string; due: string; state: SrsState };

async function states(userId: string, cardIds: string[]): Promise<StateRow[]> {
  if (!cardIds.length) return [];
  const { data, error } = await supabase.from('review_states').select('card_id, due, state').eq('user_id', userId).in('card_id', cardIds);
  if (error) throw error;
  return data as StateRow[];
}

/** Online: fresh cards + states, also saved for offline. Offline: the saved copy, or a clear error if there is none. */
async function deckStudyData(userId: string, deckId: string): Promise<Pick<DeckSnapshot, 'cards' | 'states'>> {
  try {
    // Upload reviews made offline first, or the server's older schedule would show them as due again.
    await syncPendingReviews().catch(() => {});
    const { data: cards, error } = await supabase.from('cards').select('*').eq('deck_id', deckId).order('position');
    if (error) throw error;
    const st = await states(userId, cards.map((c) => c.id));
    const fresh = { cards: cards as CardRow[], states: Object.fromEntries(st.map((s) => [s.card_id, { state: s.state, due: s.due }])) };
    await updateSnapshot(userId, deckId, fresh).catch(() => {}); // offline copy is best-effort (e.g. private browsing)
    return fresh;
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    const saved = await loadSnapshot(userId, deckId);
    if (!saved) throw new ApiError(0, 'offline_no_snapshot');
    return saved;
  }
}

/** Due cards (oldest first), then up to newLimit never-studied cards in deck order. */
export async function getStudyQueue(deckId: string, now = new Date(), newLimit = 20): Promise<CardRow[]> {
  const { cards, states: st } = await deckStudyData(await currentUserId(), deckId);
  const byId = new Map(cards.map((c) => [c.id, c]));
  const due = Object.entries(st)
    .filter(([id, s]) => byId.has(id) && new Date(s.due) <= now)
    .sort((a, b) => a[1].due.localeCompare(b[1].due))
    .map(([id]) => byId.get(id)!);
  const fresh = cards.filter((c) => !st[c.id]).slice(0, newLimit);
  return [...due, ...fresh];
}

/**
 * Writes one review to the server, scheduling from the server's current state.
 * The log goes first and is keyed by clientId: a review that was already stored is skipped, so a
 * doubled or retried sync never applies it twice.
 */
async function writeReview(userId: string, cardId: string, rating: Rating, source: 'flashcards' | 'quiz', at: Date, clientId: string) {
  const log = await supabase
    .from('review_logs')
    .upsert({ user_id: userId, card_id: cardId, rating, source, reviewed_at: at.toISOString(), client_id: clientId }, { onConflict: 'client_id', ignoreDuplicates: true })
    .select('id');
  if (log.error) throw log.error;
  if (!log.data?.length) return null; // already stored
  const { data: prev, error } = await supabase.from('review_states').select('state').eq('user_id', userId).eq('card_id', cardId).maybeSingle();
  if (error) throw error;
  const next = schedule((prev?.state as SrsState | undefined) ?? null, rating, at);
  const up = await supabase.from('review_states').upsert({ user_id: userId, card_id: cardId, state: next.state, due: next.due.toISOString() });
  if (up.error) throw up.error;
  return next;
}

export async function recordReview(cardId: string, rating: Rating, source: 'flashcards' | 'quiz', now = new Date()) {
  const userId = await currentUserId();
  const snap = await findSnapshotByCard(userId, cardId).catch(() => null);
  const clientId = crypto.randomUUID();
  let next;
  try {
    next = await writeReview(userId, cardId, rating, source, now, clientId);
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    // Offline: schedule locally so the session continues, and upload later in order.
    next = schedule(snap?.states[cardId]?.state ?? null, rating, now);
    await enqueue({ id: clientId, userId, cardId, deckId: snap?.deckId ?? '', rating, source, at: now.toISOString() });
  }
  if (snap && next) {
    snap.states[cardId] = { state: next.state, due: next.due.toISOString() };
    await saveSnapshot(userId, snap).catch(() => {});
  }
}

let syncing: Promise<number> | null = null;

/** Uploads reviews made offline, oldest first. One sync at a time; returns how many were sent. */
export function syncPendingReviews(): Promise<number> {
  syncing ??= (async () => {
    const userId = await currentUserId().catch(() => null);
    if (!userId) return 0;
    const { sent } = await flush(userId, async (r) => {
      try {
        await writeReview(userId, r.cardId, r.rating, r.source, new Date(r.at), r.id);
      } catch (e) {
        if (isNetworkError(e)) throw e; // keep it for the next sync
        // The server refused it for good (e.g. the card was deleted meanwhile): drop it so later reviews still upload.
      }
    });
    return sent;
  })().finally(() => { syncing = null; });
  return syncing;
}

export async function resetReview(cardId: string) {
  const { error } = await supabase.from('review_states').delete().eq('user_id', await currentUserId()).eq('card_id', cardId);
  if (error) throw error;
}

/** Latest rating per card for the caller (empty when offline). */
export async function lastRatings(deckId: string): Promise<Record<string, Rating>> {
  try {
    const { data: cards } = await supabase.from('cards').select('id').eq('deck_id', deckId);
    const ids = (cards ?? []).map((c) => c.id);
    if (!ids.length) return {};
    const { data, error } = await supabase.from('review_logs').select('card_id, rating, reviewed_at').eq('user_id', await currentUserId()).in('card_id', ids).order('reviewed_at', { ascending: false });
    if (error) throw error;
    const out: Record<string, Rating> = {};
    for (const r of data) out[r.card_id] ??= r.rating as Rating;
    return out;
  } catch (e) {
    if (isNetworkError(e)) return {};
    throw e;
  }
}

export async function dueCardIds(deckId: string, now = new Date()): Promise<Set<string>> {
  const { states: st } = await deckStudyData(await currentUserId(), deckId);
  return new Set(Object.entries(st).filter(([, s]) => new Date(s.due) <= now).map(([id]) => id));
}

export async function dueCounts(now = new Date()): Promise<{ deck_id: string; due: number; new: number }[]> {
  const { data, error } = await supabase.rpc('due_counts', { p_now: now.toISOString() });
  if (error) throw error;
  return data;
}
