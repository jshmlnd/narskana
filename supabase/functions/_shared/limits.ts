export type UsageKind = 'generation' | 'tutor' | 'rationale';
export type Plan = 'free' | 'paid';

export const LIMITS: Record<Plan, Record<UsageKind, number | null>> = {
  free: { generation: 5, tutor: 10, rationale: 200 },
  paid: { generation: null, tutor: null, rationale: 200 },
};

const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000; // UTC+8, no DST

/** Calendar day (YYYY-MM-DD) in Asia/Manila; daily limits reset at Manila midnight. */
export function manilaDay(now: Date): string {
  return new Date(now.getTime() + MANILA_OFFSET_MS).toISOString().slice(0, 10);
}
