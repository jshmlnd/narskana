import { supabase } from '../lib/supabase';

export type AdminReport = {
  id: string;
  deck_id: string;
  deck_title: string;
  deck_owner: string;
  reporter: string;
  reason: string;
  note: string | null;
  status: 'open' | 'dismissed' | 'actioned';
  created_at: string;
  deck_unlisted: boolean;
};
export type Invite = { code: string; max_uses: number; uses: number; disabled: boolean; created_at: string };

export const INVITE_CODE = /^[A-Z0-9-]{4,32}$/;

// No 0/O or 1/I, so a code read aloud or copied by hand isn't mistyped.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** A random invite code like NARS-7QK4MX (32^6 ≈ 1 billion options, so guessing one is impractical). */
export function makeInviteCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return 'NARS-' + Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

function must<T>(r: { data: T; error: unknown }): T {
  if (r.error) throw r.error;
  return r.data;
}

export async function listReports(): Promise<AdminReport[]> {
  return must(await supabase.rpc('admin_list_reports')) as AdminReport[];
}
export async function resolveReport(id: string, action: 'dismiss' | 'unlist') {
  must(await supabase.rpc('admin_resolve_report', { p_report: id, p_action: action }));
}
export async function clearUnlist(deckId: string) {
  must(await supabase.rpc('admin_clear_unlist', { p_deck: deckId }));
}
export async function listInvites(): Promise<Invite[]> {
  return must(await supabase.from('invite_codes').select('code, max_uses, uses, disabled, created_at').order('created_at', { ascending: false })) as Invite[];
}
export async function createInvite(code: string, maxUses: number) {
  must(await supabase.from('invite_codes').insert({ code: code.trim().toUpperCase(), max_uses: maxUses }));
}
export async function setInviteDisabled(code: string, disabled: boolean) {
  must(await supabase.from('invite_codes').update({ disabled }).eq('code', code));
}
