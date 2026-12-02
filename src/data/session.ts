import { supabase } from '../lib/supabase';
import { ApiError } from './api';

/** The signed-in user's id from the locally stored session, so it works offline. */
export async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new ApiError(401, 'signed_out');
  return id;
}

/** True when a request failed because there's no connection (thrown or returned by supabase-js). */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true;
  const message = e instanceof Error ? e.message : (e as { message?: string } | null)?.message ?? '';
  return e instanceof TypeError || /failed to fetch|networkerror|load failed|network request failed/i.test(message);
}
