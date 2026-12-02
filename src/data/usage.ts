import { supabase } from '../lib/supabase';
import { LIMITS, manilaDay, type Plan, type UsageKind } from '../../supabase/functions/_shared/limits.ts';

const COLUMN: Record<UsageKind, 'generations' | 'tutor_messages' | 'rationale_rewrites'> = {
  generation: 'generations',
  tutor: 'tutor_messages',
  rationale: 'rationale_rewrites',
};

/** Remaining uses today (Manila), or null when unlimited. Display only — the server enforces. */
export async function getRemaining(kind: UsageKind): Promise<number | null> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user!.id;
  const { data: profile } = await supabase.from('profiles').select('plan').eq('id', userId).single();
  const limit = LIMITS[(profile?.plan ?? 'free') as Plan][kind];
  if (limit === null) return null;
  const { data: usage } = await supabase
    .from('usage_daily')
    .select(COLUMN[kind])
    .eq('user_id', userId)
    .eq('day', manilaDay(new Date()))
    .maybeSingle();
  const used = (usage as Record<string, number> | null)?.[COLUMN[kind]] ?? 0;
  return Math.max(limit - used, 0);
}
