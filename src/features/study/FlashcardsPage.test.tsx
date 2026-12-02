import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { CardRow } from '../../data/types';

const card = (id: string, stem: string, status: CardRow['answer_status'] = 'suggested'): CardRow => ({
  id, deck_id: 'd1', position: 1, type: 'mcq', situation_id: null, source_number: null, stem, choices: ['Alpha', 'Bravo'],
  correct_index: 1, front: null, back: null, rationale: `why ${id}`, answer_status: status, rationale_stale: false, updated_at: '',
});

const reviews = vi.hoisted(() => ({ getStudyQueue: vi.fn(), recordReview: vi.fn() }));
vi.mock('../../data/reviews', () => reviews);
vi.mock('../../data/cards', () => ({ listCards: vi.fn().mockResolvedValue({ cards: [], situations: {} }) }));
vi.mock('../../data/decks', () => ({ getDeck: vi.fn().mockResolvedValue({ id: 'd1', title: 'Deck' }) }));

import { FlashcardsPage } from './FlashcardsPage';

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/decks/d1/flashcards']}>
      <Routes><Route path="/decks/:id/flashcards" element={<FlashcardsPage />} /></Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  reviews.getStudyQueue.mockResolvedValue([card('c1', 'First question?'), card('c2', 'Second question?', 'confirmed')]);
  reviews.recordReview.mockResolvedValue(undefined);
});

it('hides the answer until the card is flipped', async () => {
  renderPage();
  expect(await screen.findByText('First question?')).toBeInTheDocument();
  expect(screen.queryByText('why c1')).toBeNull();
  expect(screen.queryByRole('button', { name: 'Good' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Show answer' }));
  expect(screen.getByText('why c1')).toBeInTheDocument();
  expect(screen.getByText('Unverified')).toBeInTheDocument();
});

it('rating records the review and moves to the next card', async () => {
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: 'Show answer' }));
  await userEvent.click(screen.getByRole('button', { name: 'Good' }));
  expect(reviews.recordReview).toHaveBeenCalledWith('c1', 3, 'flashcards');
  expect(await screen.findByText('Second question?')).toBeInTheDocument();
});

it('shows the session summary after the last card', async () => {
  renderPage();
  for (const _ of [1, 2]) {
    await userEvent.click(await screen.findByRole('button', { name: 'Show answer' }));
    await userEvent.click(screen.getByRole('button', { name: 'Hard' }));
  }
  expect(await screen.findByText(/session complete/i)).toBeInTheDocument();
});

it('a card rated Again comes back later in the same session', async () => {
  reviews.getStudyQueue.mockResolvedValue([card('c1', 'Only question?')]);
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: 'Show answer' }));
  await userEvent.click(screen.getByRole('button', { name: 'Again' }));
  expect(await screen.findByText('Only question?')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Show answer' }));
  await userEvent.click(screen.getByRole('button', { name: 'Good' }));
  expect(await screen.findByText(/session complete/i)).toBeInTheDocument();
  expect(screen.getByLabelText('2 cards reviewed')).toBeInTheDocument();
});

it('says so when nothing is due', async () => {
  reviews.getStudyQueue.mockResolvedValue([]);
  renderPage();
  expect(await screen.findByText(/nothing due/i)).toBeInTheDocument();
});
