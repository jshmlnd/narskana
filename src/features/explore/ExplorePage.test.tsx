import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const decks = vi.hoisted(() => ({ searchPublicDecks: vi.fn() }));
const profiles = vi.hoisted(() => ({ searchProfiles: vi.fn() }));
vi.mock('../../data/decks', () => decks);
vi.mock('../../data/profiles', () => profiles);

import { ExplorePage } from './ExplorePage';

const tile = { id: 'd1', title: 'Maternal care', subject: null, draft: false, card_count: 4, confirmed_count: 2, owner: { username: 'ana' } };

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  decks.searchPublicDecks.mockReset().mockResolvedValue([tile]);
  profiles.searchProfiles.mockReset().mockResolvedValue([]);
});
afterEach(() => vi.useRealTimers());

it('shows newest public decks before searching', async () => {
  render(<MemoryRouter><ExplorePage /></MemoryRouter>);
  expect(await screen.findByText('Maternal care')).toBeInTheDocument();
  expect(screen.getByText('@ana')).toBeInTheDocument();
  expect(decks.searchPublicDecks).toHaveBeenCalledWith('');
});

it('searches once, 300 ms after typing stops', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<MemoryRouter><ExplorePage /></MemoryRouter>);
  await screen.findByText('Maternal care');
  decks.searchPublicDecks.mockClear();
  await user.type(screen.getByRole('searchbox'), 'mat');
  expect(decks.searchPublicDecks).not.toHaveBeenCalled();
  await act(async () => { await vi.advanceTimersByTimeAsync(300); });
  expect(decks.searchPublicDecks).toHaveBeenCalledTimes(1);
  expect(decks.searchPublicDecks).toHaveBeenCalledWith('mat');
  expect(profiles.searchProfiles).toHaveBeenCalledWith('mat');
});

it('says when nothing matches', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<MemoryRouter><ExplorePage /></MemoryRouter>);
  await screen.findByText('Maternal care');
  decks.searchPublicDecks.mockResolvedValue([]);
  await user.type(screen.getByRole('searchbox'), 'zzz');
  await act(async () => { await vi.advanceTimersByTimeAsync(300); });
  expect(await screen.findByText('Nothing found for "zzz"')).toBeInTheDocument();
});
