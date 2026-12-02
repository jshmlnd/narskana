import { supabase } from '../lib/supabase';
import { applyAnswer } from '../lib/answers';
import { resetReview } from './reviews';
import { currentUserId, isNetworkError } from './session';
import { ApiError } from './api';
import { loadSnapshot, updateSnapshot } from '../lib/offline/store';
import type { CardDraft, CardRow, SituationRow } from './types';

export async function listCards(deckId: string): Promise<{ cards: CardRow[]; situations: Record<string, SituationRow> }> {
  const userId = await currentUserId();
  try {
    const [cards, situations] = await Promise.all([
      supabase.from('cards').select('*').eq('deck_id', deckId).order('position'),
      supabase.from('situations').select('id, deck_id, text').eq('deck_id', deckId),
    ]);
    if (cards.error) throw cards.error;
    if (situations.error) throw situations.error;
    const fresh = { cards: cards.data as CardRow[], situations: Object.fromEntries(situations.data.map((s) => [s.id, s])) };
    await updateSnapshot(userId, deckId, fresh).catch(() => {}); // offline copy is best-effort
    return fresh;
  } catch (e) {
    if (!isNetworkError(e)) throw e;
    const saved = await loadSnapshot(userId, deckId);
    if (!saved) throw new ApiError(0, 'offline_no_snapshot');
    return { cards: saved.cards, situations: saved.situations };
  }
}

export async function createCard(draft: Omit<CardDraft, 'position' | 'answer_status' | 'rationale_stale'>): Promise<CardRow> {
  const { data: last } = await supabase.from('cards').select('position').eq('deck_id', draft.deck_id).order('position', { ascending: false }).limit(1).maybeSingle();
  const { data, error } = await supabase
    .from('cards')
    .insert({ ...draft, position: (last?.position ?? 0) + 1, answer_status: 'confirmed', rationale_stale: false })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function updateCard(id: string, patch: Partial<CardRow>): Promise<CardRow> {
  const { data, error } = await supabase.from('cards').update(patch).eq('id', id).select().single();
  if (error) throw error;
  return data;
}

export async function deleteCard(id: string) {
  const { error } = await supabase.from('cards').delete().eq('id', id);
  if (error) throw error;
}

/** Sets (and confirms) the correct answer. Returns the updated card and whether the answer changed. */
export async function setAnswer(card: CardRow, newIndex: number): Promise<{ card: CardRow; answerChanged: boolean }> {
  const { patch, answerChanged } = applyAnswer(card, newIndex);
  const updated = await updateCard(card.id, patch);
  if (answerChanged) await resetReview(card.id); // relearn the corrected answer
  return { card: updated, answerChanged };
}

export function confirmAnswer(card: CardRow) {
  return setAnswer(card, card.correct_index!);
}
