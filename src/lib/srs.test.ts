import { ratingFromQuiz, schedule } from './srs';

const now = new Date('2026-12-02T00:00:00Z');

it('schedules a first Good review in the future', () => {
  const first = schedule(null, 3, now);
  expect(first.due.getTime()).toBeGreaterThan(now.getTime());
});

it('Again comes back sooner than Good', () => {
  const again = schedule(null, 1, now);
  const good = schedule(null, 3, now);
  expect(again.due.getTime()).toBeLessThan(good.due.getTime());
});

it('a lapse after a good review shortens the interval', () => {
  const first = schedule(null, 3, now);
  const second = schedule(first.state, 3, first.due);
  const lapse = schedule(first.state, 1, first.due);
  expect(lapse.due.getTime()).toBeLessThan(second.due.getTime());
});

it('state survives a JSON round-trip (stored as jsonb)', () => {
  const first = schedule(null, 3, now);
  const restored = JSON.parse(JSON.stringify(first.state));
  expect(schedule(restored, 3, first.due).due.getTime()).toBe(schedule(first.state, 3, first.due).due.getTime());
});

it('maps quiz results to ratings', () => {
  expect(ratingFromQuiz(true)).toBe(3);
  expect(ratingFromQuiz(false)).toBe(1);
});
