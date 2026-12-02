import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { CardRow } from '../../data/types';

const { mk } = vi.hoisted(() => ({
  mk: (id: string, stem: string, position: number): CardRow => ({
    id, deck_id: 'd1', position, type: 'mcq', situation_id: null, source_number: null, stem, choices: ['Alpha', 'Bravo'],
    correct_index: 1, front: null, back: null, rationale: `because ${id}`, answer_status: 'confirmed', rationale_stale: false, updated_at: '',
  }),
}));

const reviews = vi.hoisted(() => ({ recordReview: vi.fn(), lastRatings: vi.fn(), dueCardIds: vi.fn() }));
vi.mock('../../data/reviews', () => reviews);
vi.mock('../../data/cards', () => ({ listCards: vi.fn().mockResolvedValue({ cards: [mk('q1', 'Question one?', 1), mk('q2', 'Question two?', 2)], situations: {} }) }));

import { QuizPage } from './QuizPage';

beforeEach(() => {
  reviews.recordReview.mockResolvedValue(undefined);
  reviews.lastRatings.mockResolvedValue({});
  reviews.dueCardIds.mockResolvedValue(new Set());
});

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/decks/d1/quiz?set=all']}>
      <Routes><Route path="/decks/:id/quiz" element={<QuizPage />} /></Routes>
    </MemoryRouter>,
  );
}

it('marks a wrong pick and records Again', async () => {
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: /Alpha/ }));
  expect(screen.getByText('Incorrect')).toBeInTheDocument();
  expect(screen.getByText('because q1')).toBeInTheDocument();
  expect(reviews.recordReview).toHaveBeenCalledWith('q1', 1, 'quiz');
});

it('scores the quiz and lists the misses', async () => {
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: /Alpha/ })); // wrong
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await userEvent.click(await screen.findByRole('button', { name: /Bravo/ })); // right
  expect(screen.getByText('Correct')).toBeInTheDocument();
  expect(reviews.recordReview).toHaveBeenLastCalledWith('q2', 3, 'quiz');
  await userEvent.click(screen.getByRole('button', { name: 'See results' }));
  expect(await screen.findByLabelText('1 / 2')).toBeInTheDocument();
  expect(screen.getByText('Question one?')).toBeInTheDocument();
  expect(screen.queryByText('Question two?')).toBeNull();
});
