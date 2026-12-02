import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

export class ApiError extends Error {
  constructor(public status: number, public code: string, public retryAfterMs?: number) {
    super(`${status} ${code}`);
  }
}

/** Calls an Edge Function; non-2xx JSON `{ error, retryAfterMs? }` becomes an ApiError. */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (!error) return data as T;
  if (error instanceof FunctionsHttpError) {
    const res = error.context as Response;
    const payload = await res.json().catch(() => ({}));
    throw new ApiError(res.status, payload.error ?? 'unknown', payload.retryAfterMs);
  }
  throw new ApiError(0, 'network');
}
