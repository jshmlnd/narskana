import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../data/decks', () => ({ getDeckView: vi.fn().mockResolvedValue(null) }));
vi.mock('../../data/cards', () => ({ listCards: vi.fn().mockResolvedValue({ cards: [], situations: {} }) }));
vi.mock('../../app/useMe', () => ({ useMe: () => ({ id: 'me', username: 'me', role: 'user' }) }));

import { DeckPage } from './DeckPage';

it('private, unlisted and missing decks all look the same: not available', async () => {
  render(<MemoryRouter initialEntries={['/decks/x']}><Routes><Route path="/decks/:id" element={<DeckPage />} /></Routes></MemoryRouter>);
  expect(await screen.findByText("This deck isn't available.")).toBeInTheDocument();
});
