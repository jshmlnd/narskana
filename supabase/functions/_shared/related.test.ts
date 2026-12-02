import { pickRelated, type TutorCard } from './related.ts';

const card = (id: string, position: number, text: Partial<TutorCard>): TutorCard => ({
  id, position, type: 'basic', stem: null, choices: null, correct_index: null, front: null, back: null,
  rationale: '', answer_status: 'confirmed', situation: null, ...text,
});

const cards = [
  card('a', 1, { front: 'Crude birth rate formula', back: 'Live births / mid-year population x 1000' }),
  card('b', 2, { type: 'mcq', stem: 'Primary focus of community health nursing', choices: ['Promotion', 'Cure'], correct_index: 0 }),
  card('c', 3, { front: 'Swaroop index', back: 'Deaths 50 and above / total deaths' }),
];

it('ranks the card that shares the most words first', () => {
  expect(pickRelated(cards, 'What is the crude birth rate formula?', null)[0].id).toBe('a');
});

it('leaves out the current card and unrelated cards', () => {
  const r = pickRelated(cards, 'crude birth rate and community health', 'a');
  expect(r.map((c) => c.id)).toEqual(['b']);
});

it('returns nothing when no words overlap', () => {
  expect(pickRelated(cards, 'hello there', null)).toEqual([]);
});

it('returns at most max cards', () => {
  const many = Array.from({ length: 20 }, (_, i) => card(`m${i}`, i, { front: 'measles vaccine schedule' }));
  expect(pickRelated(many, 'measles vaccine', null)).toHaveLength(8);
});
