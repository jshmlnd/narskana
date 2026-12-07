import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { CardRow, DeckRow } from '../../data/types';

const decks = vi.hoisted(() => ({ importDeck: vi.fn() }));
vi.mock('../../data/likes', () => ({ getLikes: vi.fn().mockResolvedValue({ count: 0, liked: false }), setLiked: vi.fn() }));
vi.mock('../../data/decks', () => decks);
vi.mock('../../data/reports', () => ({ reportDeck: vi.fn() }));

import { PublicDeckView } from './PublicDeckView';

const deck: DeckRow = {
  id: 'd1', owner_id: 'o1', title: 'NP1 Recall', description: null, subject: null, visibility: 'public', source: 'upload',
  source_filename: null, draft: false, created_at: '', updated_at: '', unlisted_by_admin: false, imported_from: null,
};
const card = (id: string, status: CardRow['answer_status']): CardRow => ({
  id, deck_id: 'd1', position: 1, type: 'mcq', situation_id: null, source_number: 1, stem: `Stem ${id}`, choices: ['a', 'b'],
  correct_index: 0, front: null, back: null, rationale: `why ${id}`, answer_status: status, rationale_stale: false, updated_at: '',
});

function renderView() {
  render(
    <MemoryRouter initialEntries={['/decks/d1']}>
      <Routes>
        <Route path="/decks/d1" element={<PublicDeckView deck={deck} owner={{ id: 'o1', username: 'owner', display_name: 'Ana', avatar_url: null }} counts={{ card_count: 3, confirmed_count: 2 }} cards={[card('c1', 'suggested'), card('c2', 'confirmed')]} situations={{}} />} />
        <Route path="/decks/:id" element={<p>landed on copy</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

it('shows the owner and confirmation count, with no owner controls', () => {
  renderView();
  expect(screen.getByRole('link', { name: /@owner/ })).toHaveAttribute('href', '/u/owner');
  expect(screen.getByText('2/3 confirmed')).toBeInTheDocument();
  expect(screen.queryByText('Unverified')).toBeNull();
  expect(screen.getAllByText('Explanation:')).toHaveLength(2);
  for (const name of ['Add card', 'Check answers', 'Delete deck']) expect(screen.queryByRole('button', { name })).toBeNull();
});

it('import copies the deck and opens the copy', async () => {
  decks.importDeck.mockResolvedValue('new1');
  renderView();
  await userEvent.click(screen.getByRole('button', { name: 'Import' }));
  expect(decks.importDeck).toHaveBeenCalledWith('d1');
  expect(await screen.findByText('landed on copy')).toBeInTheDocument();
});
