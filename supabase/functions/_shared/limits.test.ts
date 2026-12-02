import { LIMITS, manilaDay } from './limits.ts';

it('uses the Manila calendar day', () => {
  expect(manilaDay(new Date('2026-12-02T15:59:00Z'))).toBe('2026-12-02'); // 23:59 Manila
  expect(manilaDay(new Date('2026-12-02T16:01:00Z'))).toBe('2026-12-03'); // 00:01 Manila
  expect(manilaDay(new Date('2026-12-31T16:00:00Z'))).toBe('2027-01-01'); // new year in Manila
});

it('has the spec limits per plan', () => {
  expect(LIMITS.free.generation).toBe(5);
  expect(LIMITS.free.tutor).toBe(10);
  expect(LIMITS.free.rationale).toBe(200);
  expect(LIMITS.paid.generation).toBeNull();
  expect(LIMITS.paid.tutor).toBeNull();
  expect(LIMITS.paid.rationale).toBe(200);
});
