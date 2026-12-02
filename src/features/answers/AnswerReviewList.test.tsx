import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CardRow } from '../../data/types';

const cards = vi.hoisted(() => ({ setAnswer: vi.fn(), confirmAnswer: vi.fn(), deleteCard: vi.fn(), updateCard: vi.fn() }));
vi.mock('../../data/cards', () => cards);

import { AnswerReviewList } from './AnswerReviewList';

const mk = (id: string, n: number): CardRow => ({
  id, deck_id: 'd1', position: n, type: 'mcq', situation_id: null, source_number: n, stem: `Question ${n}?`,
  choices: ['Alpha', 'Bravo', 'Charlie'], correct_index: 1, front: null, back: null, rationale: 'r',
  answer_status: 'suggested', rationale_stale: false, updated_at: '',
});

const confirmed = (c: CardRow, idx = c.correct_index!) => ({ ...c, correct_index: idx, answer_status: 'confirmed' as const, rationale_stale: idx !== c.correct_index });

beforeEach(() => {
  cards.setAnswer.mockImplementation(async (c: CardRow, i: number) => ({ card: confirmed(c, i), answerChanged: i !== c.correct_index }));
  cards.confirmAnswer.mockImplementation(async (c: CardRow) => ({ card: confirmed(c), answerChanged: false }));
});

it('tapping another letter corrects the answer and reports the change', async () => {
  const onAnswerChanged = vi.fn();
  const c1 = mk('c1', 1);
  render(<AnswerReviewList cards={[c1, mk('c2', 2)]} situations={{}} mode="check" onAnswerChanged={onAnswerChanged} rewriteStatus="idle" onRetryRewrite={() => {}} />);
  await userEvent.click(screen.getAllByRole('button', { name: 'Answer C' })[0]);
  expect(cards.setAnswer).toHaveBeenCalledWith(c1, 2);
  expect(onAnswerChanged).toHaveBeenCalled();
  expect(screen.getByText('1/2 confirmed')).toBeInTheDocument();
});

it('✓ confirms the AI pick without marking a change', async () => {
  const onAnswerChanged = vi.fn();
  render(<AnswerReviewList cards={[mk('c1', 1), mk('c2', 2)]} situations={{}} mode="check" onAnswerChanged={onAnswerChanged} rewriteStatus="idle" onRetryRewrite={() => {}} />);
  expect(screen.getByText('0/2 confirmed')).toBeInTheDocument();
  await userEvent.click(screen.getAllByRole('button', { name: 'Confirm answer' })[0]);
  expect(cards.confirmAnswer).toHaveBeenCalled();
  expect(onAnswerChanged).not.toHaveBeenCalled();
  expect(screen.getByText('1/2 confirmed')).toBeInTheDocument();
});

it('shows question numbers and the AI pick', () => {
  render(<AnswerReviewList cards={[mk('c1', 7)]} situations={{}} mode="check" onAnswerChanged={() => {}} rewriteStatus="idle" onRetryRewrite={() => {}} />);
  expect(screen.getByText('Q7')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Answer B' })).toHaveAttribute('aria-pressed', 'true');
});

it('edit and delete exist only while reviewing a draft', () => {
  const { rerender } = render(<AnswerReviewList cards={[mk('c1', 1)]} situations={{}} mode="check" onAnswerChanged={() => {}} rewriteStatus="idle" onRetryRewrite={() => {}} />);
  expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  rerender(<AnswerReviewList cards={[mk('c1', 1)]} situations={{}} mode="draft" onAnswerChanged={() => {}} rewriteStatus="idle" onRetryRewrite={() => {}} />);
  expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
});

it('a stale explanation shows updating, then a retry when the rewrite failed', () => {
  const stale = { ...mk('c1', 1), answer_status: 'confirmed' as const, rationale_stale: true };
  const { rerender } = render(<AnswerReviewList cards={[stale]} situations={{}} mode="check" onAnswerChanged={() => {}} rewriteStatus="updating" onRetryRewrite={() => {}} />);
  expect(screen.getByText('Updating explanation…')).toBeInTheDocument();
  rerender(<AnswerReviewList cards={[stale]} situations={{}} mode="check" onAnswerChanged={() => {}} rewriteStatus="failed" onRetryRewrite={() => {}} />);
  expect(screen.getByText('Explanation may not match the answer')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
});

it('keeps a correction when the parent re-renders with the same server rows', async () => {
  const rows = [mk('c1', 1), mk('c2', 2)];
  const props = { situations: {}, mode: 'check' as const, onAnswerChanged: () => {}, onRetryRewrite: () => {} };
  const { rerender } = render(<AnswerReviewList cards={rows} rewriteStatus="idle" {...props} />);
  await userEvent.click(screen.getAllByRole('button', { name: 'Answer C' })[0]);
  expect(screen.getByText('1/2 confirmed')).toBeInTheDocument();
  rerender(<AnswerReviewList cards={[...rows]} rewriteStatus="updating" {...props} />); // new array, same rows
  expect(screen.getByText('1/2 confirmed')).toBeInTheDocument();
});

it('takes fresh rows from the server after a reload', () => {
  const props = { situations: {}, mode: 'check' as const, onAnswerChanged: () => {}, onRetryRewrite: () => {}, rewriteStatus: 'idle' as const };
  const { rerender } = render(<AnswerReviewList cards={[mk('c1', 1)]} {...props} />);
  rerender(<AnswerReviewList cards={[{ ...mk('c1', 1), answer_status: 'confirmed', rationale: 'fresh why', updated_at: 'later' }]} {...props} />);
  expect(screen.getByText('fresh why')).toBeInTheDocument();
});
