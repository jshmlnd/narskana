import { supabase } from '../lib/supabase';

export async function getLikes(deckId: string): Promise<{ count: number; liked: boolean }> {
  const { data: auth } = await supabase.auth.getUser();
  const [counts, mine] = await Promise.all([
    supabase.from('deck_like_counts').select('like_count').eq('deck_id', deckId).maybeSingle(),
    supabase.from('deck_likes').select('deck_id').eq('deck_id', deckId).eq('user_id', auth.user!.id).maybeSingle(),
  ]);
  if (counts.error) throw counts.error;
  if (mine.error) throw mine.error;
  return { count: counts.data?.like_count ?? 0, liked: !!mine.data };
}

export async function setLiked(deckId: string, liked: boolean): Promise<void> {
  const { data: auth } = await supabase.auth.getUser();
  const { error } = liked
    ? await supabase.from('deck_likes').insert({ deck_id: deckId })
    : await supabase.from('deck_likes').delete().eq('deck_id', deckId).eq('user_id', auth.user!.id);
  if (error && error.code !== '23505') throw error; // double-tap like: already liked is fine
}
