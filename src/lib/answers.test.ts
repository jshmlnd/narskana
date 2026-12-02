import { applyAnswer } from './answers';

it('changing the answer confirms it and marks the rationale stale', () => {
  expect(applyAnswer({ correct_index: 1, rationale_stale: false }, 2)).toEqual({
    patch: { correct_index: 2, answer_status: 'confirmed', rationale_stale: true },
    answerChanged: true,
  });
});

it('confirming the same answer keeps the rationale fresh', () => {
  expect(applyAnswer({ correct_index: 1, rationale_stale: false }, 1)).toEqual({
    patch: { correct_index: 1, answer_status: 'confirmed', rationale_stale: false },
    answerChanged: false,
  });
});

it('a rationale already stale stays stale', () => {
  expect(applyAnswer({ correct_index: 1, rationale_stale: true }, 1).patch.rationale_stale).toBe(true);
});
