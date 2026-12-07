import { render, screen } from '@testing-library/react';
import { McqView } from './McqView';
import type { CardRow } from '../data/types';

const card: CardRow = {
  id: 'c1', deck_id: 'd1', position: 1, type: 'mcq', situation_id: 's1', source_number: 7,
  stem: 'The primary focus of CHN is:', choices: ['Alpha', 'Bravo', 'Charlie', 'Delta'], correct_index: 2,
  front: null, back: null, rationale: 'Because prevention.', answer_status: 'suggested', rationale_stale: false, updated_at: '',
};

it('hides the answer until asked', () => {
  render(<McqView card={card} situation={null} showAnswer={false} />);
  expect(screen.getByText('The primary focus of CHN is:')).toBeInTheDocument();
  expect(screen.queryByText('Because prevention.')).toBeNull();
  expect(screen.queryByText('Unverified')).toBeNull();
});

it('marks a suggested answer as Unverified', () => {
  render(<McqView card={card} situation={null} showAnswer />);
  expect(screen.getByText('Unverified')).toBeInTheDocument();
  expect(screen.getByText('Because prevention.')).toBeInTheDocument();
  expect(screen.getByText('Charlie').closest('[data-correct]')).toHaveAttribute('data-correct', 'true');
});

it('shows no badge for a confirmed answer', () => {
  render(<McqView card={{ ...card, answer_status: 'confirmed' }} situation={null} showAnswer />);
  expect(screen.queryByText('Unverified')).toBeNull();
});

it('warns when the explanation is stale', () => {
  render(<McqView card={{ ...card, rationale_stale: true }} situation={null} showAnswer />);
  expect(screen.getByText('Explanation may not match the answer')).toBeInTheDocument();
});

it('shows the situation collapsed behind a toggle', () => {
  render(<McqView card={card} situation={{ id: 's1', deck_id: 'd1', text: 'Situation 1: Nurse Larry was hired' }} showAnswer={false} />);
  expect(screen.getByRole('button', { name: /situation/i })).toHaveAttribute('aria-expanded', 'false');
});

it('the right answer is green and a wrong pick is red', () => {
  render(<McqView card={card} situation={null} showAnswer picked={0} />);
  expect(screen.getByText('Charlie')).toHaveClass('hl-green'); // green highlighter on the right answer
  expect(screen.getByText('Alpha')).toHaveClass('pen-strike'); // red pen through the wrong pick
});
