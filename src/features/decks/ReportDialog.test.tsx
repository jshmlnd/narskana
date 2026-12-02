import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const reports = vi.hoisted(() => ({ reportDeck: vi.fn() }));
vi.mock('../../data/reports', () => reports);

import { ReportDialog } from './ReportDialog';

beforeEach(() => reports.reportDeck.mockReset().mockResolvedValue('sent'));

it('needs a reason before sending', () => {
  render(<ReportDialog deckId="d1" onClose={() => {}} />);
  expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();
});

it('sends the reason and note, then thanks the reporter', async () => {
  render(<ReportDialog deckId="d1" onClose={() => {}} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Wrong answers' }));
  await userEvent.type(screen.getByRole('textbox'), 'note');
  expect(screen.getByText('4/500')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(reports.reportDeck).toHaveBeenCalledWith('d1', 'wrong_answers', 'note');
  expect(await screen.findByText("Thanks — we'll take a look.")).toBeInTheDocument();
});

it('says so when the user already reported this deck', async () => {
  reports.reportDeck.mockResolvedValue('already_reported');
  render(<ReportDialog deckId="d1" onClose={() => {}} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Copyright (review center material)' }));
  await userEvent.click(screen.getByRole('button', { name: 'Send' }));
  expect(await screen.findByText("You've already reported this deck.")).toBeInTheDocument();
});
