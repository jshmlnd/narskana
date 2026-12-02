import { supabase } from '../lib/supabase';

export type ReportReason = 'copyright' | 'wrong_answers' | 'inappropriate' | 'other';

export async function reportDeck(deckId: string, reason: ReportReason, note: string): Promise<'sent' | 'already_reported'> {
  const { error } = await supabase.from('reports').insert({ deck_id: deckId, reason, note: note.trim() || null });
  if (error?.code === '23505') return 'already_reported'; // one open report per user per deck
  if (error) throw error;
  return 'sent';
}
