import { fireEvent, render, screen } from '@testing-library/react';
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

// The real Stack animates with transforms; this stand-in exposes its onChange so the page's reaction can be tested.
const stackMounts = vi.hoisted(() => ({ count: 0 }));
vi.mock('../../components/reactbits/Stack', async () => {
  const { useEffect } = await import('react');
  return {
    default: function FakeStack(props: { cards: React.ReactNode[]; onChange?: (i: number) => void }) {
      // Like the real Stack, it reports its starting order (top card 0) when it mounts.
      useEffect(() => { stackMounts.count++; props.onChange?.(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
      return <div>{props.cards}<button onClick={() => props.onChange?.(1)}>shuffle stack</button></div>;
    },
  };
});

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
  expect(screen.getByText('Question')).toBeInTheDocument();
  expect(screen.queryByText('Bravo')).toBeNull(); // no choices on the front
  await userEvent.click(screen.getByRole('button', { name: 'Show answer' }));
  expect(screen.getByText('Answer')).toBeInTheDocument();
  expect(screen.getByText('Bravo')).toBeInTheDocument();
  expect(screen.queryByText('First question?')).toBeNull(); // the back is just the answer
  expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument();
  expect(screen.queryByText('why c1')).toBeNull(); // explanations live on the deck page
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

it('clicking the card or pressing Space flips it both ways', async () => {
  renderPage();
  await userEvent.click(await screen.findByText('First question?'));
  expect(screen.getByText('Bravo')).toBeInTheDocument();
  await userEvent.keyboard(' ');
  expect(screen.getByText('First question?')).toBeInTheDocument();
});

const showChoices = async () => userEvent.click(await screen.findByRole('button', { name: 'Show choices' }));

it('tapping a wrong choice says Incorrect and reveals the answer', async () => {
  renderPage();
  await showChoices();
  await userEvent.click(screen.getByRole('button', { name: /A\. Alpha/ }));
  expect(screen.getByText('Incorrect')).toBeInTheDocument();
  expect(screen.getByText('Bravo')).toBeInTheDocument(); // answer revealed
  expect(screen.getByText('Alpha')).toHaveClass('pen-strike');
  expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument(); // she still rates it
});

it('tapping the right choice says Correct', async () => {
  renderPage();
  await showChoices();
  await userEvent.click(screen.getByRole('button', { name: /B\. Bravo/ }));
  expect(screen.getByText('Correct')).toBeInTheDocument();
});

it('the next card starts fresh after rating', async () => {
  renderPage();
  await showChoices();
  await userEvent.click(screen.getByRole('button', { name: /A\. Alpha/ }));
  await userEvent.click(screen.getByRole('button', { name: 'Good' }));
  expect(await screen.findByText('Second question?')).toBeInTheDocument();
  expect(screen.queryByText('Incorrect')).toBeNull();
  expect(screen.queryByText('Alpha')).toBeNull(); // choices hidden again
});

it('reads the visible side aloud without flipping', async () => {
  const speak = vi.fn();
  vi.stubGlobal('speechSynthesis', { speak, cancel: vi.fn() });
  vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
  renderPage();
  await userEvent.click(await screen.findByRole('button', { name: 'Read aloud' }));
  expect(speak.mock.calls[0][0].text).toBe('First question?');
  expect(screen.getByText('Question')).toBeInTheDocument();
  vi.unstubAllGlobals();
});

it('when the stack reorders itself, the page rebuilds it with the current card on top', async () => {
  renderPage();
  await screen.findByText('First question?');
  const before = stackMounts.count;
  await userEvent.click(screen.getByRole('button', { name: 'shuffle stack' }));
  expect(stackMounts.count).toBe(before + 1);
  expect(screen.getByText('First question?')).toBeInTheDocument();
});
