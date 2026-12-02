import { parseGeneratedChunk, SchemaError } from './schema.ts';

const mcq = { type: 'mcq', source_number: 2, situation_key: 's1', stem: ' Q? ', choices: ['a', 'b', 'c', 'd'], correct_index: 2, rationale: 'r' };
const base = { mode: 'mcq_extract', situations: [{ key: 's1', text: 'Situation 1' }] };

it('keeps a valid mcq and trims strings', () => {
  const { chunk, dropped } = parseGeneratedChunk({ ...base, cards: [mcq] });
  expect(dropped).toBe(0);
  expect(chunk.cards[0]).toEqual({ ...mcq, stem: 'Q?' });
  expect(chunk.situations).toEqual([{ key: 's1', text: 'Situation 1' }]);
});

it.each([
  ['one choice', { ...mcq, choices: ['a'], correct_index: 0 }],
  ['seven choices', { ...mcq, choices: ['a', 'b', 'c', 'd', 'e', 'f', 'g'] }],
  ['answer out of range', { ...mcq, correct_index: 4 }],
  ['non-integer answer', { ...mcq, correct_index: 1.5 }],
  ['empty stem', { ...mcq, stem: '  ' }],
  ['empty choice', { ...mcq, choices: ['a', ''] , correct_index: 0 }],
  ['basic without back', { type: 'basic', front: 'f', back: '', rationale: '' }],
  ['unknown type', { type: 'essay' }],
])('drops a card with %s', (_name, card) => {
  const { chunk, dropped } = parseGeneratedChunk({ ...base, cards: [card, mcq] });
  expect(dropped).toBe(1);
  expect(chunk.cards).toHaveLength(1);
});

it('nulls a situation_key with no matching situation', () => {
  const { chunk } = parseGeneratedChunk({ ...base, cards: [{ ...mcq, situation_key: 's9' }] });
  expect((chunk.cards[0] as { situation_key: string | null }).situation_key).toBeNull();
});

it('accepts basic cards and defaults missing rationale', () => {
  const { chunk } = parseGeneratedChunk({ mode: 'notes', situations: [], cards: [{ type: 'basic', front: 'F', back: 'B' }] });
  expect(chunk.cards[0]).toEqual({ type: 'basic', front: 'F', back: 'B', rationale: '' });
});

it('rejects output without a cards array', () => {
  expect(() => parseGeneratedChunk({})).toThrow(SchemaError);
  expect(() => parseGeneratedChunk('nope')).toThrow(SchemaError);
});
