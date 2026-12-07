import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const reviews = vi.hoisted(() => ({ dueCounts: vi.fn() }));
const decks = vi.hoisted(() => ({ deckTitles: vi.fn() }));
vi.mock('../../data/reviews', () => reviews);
vi.mock('../../data/decks', () => ({ ...decks, cardCounts: vi.fn().mockResolvedValue({ theirs: { card_count: 10, confirmed_count: 4 } }) }));

import { HomePage } from './HomePage';

it("lists someone else's public deck the user is studying", async () => {
  reviews.dueCounts.mockResolvedValue([{ deck_id: 'theirs', due: 3, new: 0 }]);
  decks.deckTitles.mockResolvedValue({ theirs: 'Friend’s CHN deck' });
  render(<MemoryRouter><HomePage /></MemoryRouter>);
  expect(await screen.findByText('Friend’s CHN deck')).toBeInTheDocument();
  expect(screen.getByText('3 due')).toBeInTheDocument();
  expect(decks.deckTitles).toHaveBeenCalledWith(['theirs']);
});
