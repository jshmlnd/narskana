import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DeckRow } from '../../data/types';

const decks = vi.hoisted(() => ({ setVisibility: vi.fn() }));
vi.mock('../../data/decks', () => decks);

import { VisibilityControl, COPYRIGHT_WARNING } from './VisibilityControl';

const deck = (over: Partial<DeckRow> = {}): DeckRow => ({
  id: 'd1', owner_id: 'u1', title: 'T', description: null, subject: null, visibility: 'private', source: 'manual',
  source_filename: null, draft: false, created_at: '', updated_at: '', unlisted_by_admin: false, imported_from: null, ...over,
});

beforeEach(() => decks.setVisibility.mockReset().mockResolvedValue(undefined));

it('a hand-made deck goes public immediately', async () => {
  const onChange = vi.fn();
  render(<VisibilityControl deck={deck()} onChange={onChange} />);
  await userEvent.click(screen.getByRole('button', { name: 'Public' }));
  expect(decks.setVisibility).toHaveBeenCalledWith('d1', 'public');
  expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ visibility: 'public' }));
});

it('an uploaded deck needs the copyright box ticked first', async () => {
  render(<VisibilityControl deck={deck({ source: 'upload' })} onChange={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: 'Public' }));
  expect(screen.getByText(COPYRIGHT_WARNING)).toBeInTheDocument();
  expect(COPYRIGHT_WARNING).toBe("This deck may contain your review center's copyrighted material. Only make it public if you have the right to share it.");
  const go = screen.getByRole('button', { name: 'Make public' });
  expect(go).toBeDisabled();
  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.click(go);
  expect(decks.setVisibility).toHaveBeenCalledWith('d1', 'public');
});

it('an imported deck also shows the warning, and cancel changes nothing', async () => {
  render(<VisibilityControl deck={deck({ source: 'import' })} onChange={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: 'Public' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(decks.setVisibility).not.toHaveBeenCalled();
  expect(screen.queryByText(COPYRIGHT_WARNING)).toBeNull();
});

it('an unlisted deck cannot be made public', () => {
  render(<VisibilityControl deck={deck({ unlisted_by_admin: true })} onChange={() => {}} />);
  expect(screen.getByText('Unlisted by admin')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Public' })).toBeDisabled();
});

it('a draft must be reviewed first', () => {
  render(<VisibilityControl deck={deck({ draft: true })} onChange={() => {}} />);
  expect(screen.getByText('Finish reviewing this deck first')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Public' })).toBeDisabled();
});

it('making it private needs no confirmation', async () => {
  render(<VisibilityControl deck={deck({ visibility: 'public', source: 'upload' })} onChange={() => {}} />);
  await userEvent.click(screen.getByRole('button', { name: 'Private' }));
  expect(decks.setVisibility).toHaveBeenCalledWith('d1', 'private');
});
