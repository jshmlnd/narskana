import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const likes = vi.hoisted(() => ({ getLikes: vi.fn(), setLiked: vi.fn() }));
vi.mock('../../data/likes', () => likes);

import { DeckLike } from './DeckLike';

beforeEach(() => {
  likes.getLikes.mockReset().mockResolvedValue({ count: 4, liked: false });
  likes.setLiked.mockReset().mockResolvedValue(undefined);
});

it('shows the like count and lets a visitor like the deck', async () => {
  render(<DeckLike deckId="d1" isOwner={false} />);
  const heart = await screen.findByRole('button', { name: /Like, 4/ });
  expect(heart).toHaveAttribute('aria-pressed', 'false');
  await userEvent.click(heart);
  await waitFor(() => expect(likes.setLiked).toHaveBeenCalledWith('d1', true));
});

it('the owner sees the count but cannot like their own deck', async () => {
  render(<DeckLike deckId="d1" isOwner />);
  expect(await screen.findByRole('button', { name: /Like, 4/ })).toBeDisabled();
});
