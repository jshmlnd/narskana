import { vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ supabase: {} }));
import { INVITE_CODE, makeInviteCode } from './admin';

it('makes valid, easy-to-read, varied invite codes', () => {
  const codes = Array.from({ length: 200 }, makeInviteCode);
  for (const c of codes) {
    expect(c).toMatch(/^NARS-[A-Z2-9]{6}$/);
    expect(c).toMatch(INVITE_CODE);
    expect(c.slice(5)).not.toMatch(/[01OI]/);
  }
  expect(new Set(codes).size).toBeGreaterThan(195);
});
