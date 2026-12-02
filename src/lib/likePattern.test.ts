import { likePattern } from './likePattern';

it('escapes LIKE wildcards and wraps in %', () => {
  expect(likePattern(' 100%_off\\ ')).toBe('%100\\%\\_off\\\\%');
  expect(likePattern('maternal')).toBe('%maternal%');
});

it('matches everything for an empty query', () => {
  expect(likePattern('')).toBe('%');
  expect(likePattern('   ')).toBe('%');
});
