import { buildQuizSet } from './quizSet';
import type { CardRow } from '../data/types';

const mk = (id: string, position: number, answer_status: CardRow['answer_status']): CardRow => ({
  id, deck_id: 'd', position, type: 'mcq', situation_id: null, source_number: null, stem: id, choices: ['a', 'b'],
  correct_index: 0, front: null, back: null, rationale: '', answer_status, rationale_stale: false, updated_at: '',
});
const c1 = mk('c1', 1, 'suggested');
const c2 = mk('c2', 2, 'confirmed');
const c3 = mk('c3', 3, 'confirmed');
const cards = [c3, c1, c2]; // unordered input
const ctx = { dueIds: new Set(['c3']), lastRatings: { c2: 1, c3: 3 } as const };

it('all keeps deck order', () => expect(buildQuizSet(cards, 'all', ctx)).toEqual([c1, c2, c3]));
it('unconfirmed = AI-suggested answers', () => expect(buildQuizSet(cards, 'unconfirmed', ctx)).toEqual([c1]));
it('missed = last rating was Again', () => expect(buildQuizSet(cards, 'missed', ctx)).toEqual([c2]));
it('due = scheduled for now', () => expect(buildQuizSet(cards, 'due', ctx)).toEqual([c3]));
