import { supabase } from '../lib/supabase';
import { callFunction } from './api';

export type TutorMessage = { role: 'user' | 'assistant'; content: string; created_at: string };

/** The signed-in user's last 50 messages for this deck, oldest first (RLS returns only their own). */
export async function tutorHistory(deckId: string): Promise<TutorMessage[]> {
  const { data, error } = await supabase
    .from('tutor_messages')
    .select('role, content, created_at')
    .eq('deck_id', deckId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data as TutorMessage[]).reverse();
}

export async function askTutor(deckId: string, message: string, cardId?: string | null): Promise<string> {
  const { reply } = await callFunction<{ reply: string }>('tutor', { deckId, message, cardId: cardId ?? null });
  return reply;
}
