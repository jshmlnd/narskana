import { buildTutorContext, MAX_CONTEXT_CHARS } from './prompts.ts';
import type { TutorCard } from './related.ts';

const situation = 'Situation 1: ' + 'A very long case description. '.repeat(100); // ~3000 chars
const card = (id: string, extra: Partial<TutorCard> = {}): TutorCard => ({
  id, position: 1, type: 'mcq', stem: `Question ${id}?`, choices: ['a', 'b'], correct_index: 0, front: null, back: null,
  rationale: 'r', answer_status: 'confirmed', situation, ...extra,
});

it('stays under the size budget and prints a shared situation once', () => {
  const ctx = buildTutorContext('Deck', card('cur'), Array.from({ length: 8 }, (_, i) => card(`r${i}`)));
  expect(ctx.length).toBeLessThanOrEqual(MAX_CONTEXT_CHARS);
  expect(ctx.split('A very long case description.').length - 1).toBeLessThanOrEqual(100); // one copy at most
  expect(ctx).toContain('Question cur?'); // the card being asked about always stays
});

it('cuts a giant field instead of failing', () => {
  const ctx = buildTutorContext('Deck', card('cur', { situation: null, rationale: 'x'.repeat(50_000) }), []);
  expect(ctx.length).toBeLessThanOrEqual(MAX_CONTEXT_CHARS);
  expect(ctx).toContain('Question cur?');
});
