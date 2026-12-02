import { supabase } from '../lib/supabase';
import { ApiError } from './api';
import { likePattern } from '../lib/likePattern';
import type { ProfileRow } from './types';

const COLUMNS = 'id, username, display_name, avatar_url, bio, plan, role';
const AVATAR_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

export async function getProfileByUsername(username: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase.from('profiles').select(COLUMNS).eq('username', username.toLowerCase()).maybeSingle();
  if (error) throw error;
  return data as ProfileRow | null;
}

export async function updateMyProfile(patch: { username?: string; display_name?: string | null; bio?: string | null; avatar_url?: string | null }): Promise<ProfileRow> {
  const { data: auth } = await supabase.auth.getUser();
  const { data, error } = await supabase.from('profiles').update(patch).eq('id', auth.user!.id).select(COLUMNS).single();
  if (error?.code === '23505') throw new ApiError(0, 'username_taken');
  if (error) throw error;
  return data as ProfileRow;
}

/** Uploads to avatars/<uid>/ and returns the public URL. Checked here too so bad files never upload. */
export async function uploadAvatar(file: File): Promise<string> {
  const ext = AVATAR_TYPES[file.type];
  if (!ext || file.size > MAX_AVATAR_BYTES) throw new ApiError(0, 'bad_image');
  const { data: auth } = await supabase.auth.getUser();
  const path = `${auth.user!.id}/avatar-${Date.now()}.${ext}`;
  const bucket = supabase.storage.from('avatars');
  const { error } = await bucket.upload(path, file, { contentType: file.type });
  if (error) throw error;
  return bucket.getPublicUrl(path).data.publicUrl;
}

export async function searchProfiles(q: string): Promise<ProfileRow[]> {
  // or() takes a filter string: drop characters that would end the value or add conditions.
  const p = likePattern(q.replace(/[,()"]/g, ' '));
  const { data, error } = await supabase.from('profiles').select(COLUMNS).or(`username.ilike.${p},display_name.ilike.${p}`).limit(10);
  if (error) throw error;
  return data as ProfileRow[];
}
