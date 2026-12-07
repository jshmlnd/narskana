import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const admin = vi.hoisted(() => ({ listReports: vi.fn(), resolveReport: vi.fn(), clearUnlist: vi.fn() }));
vi.mock('../../data/admin', () => admin);

import { ReportsPanel } from './ReportsPanel';

const base = { deck_owner: 'owner', reporter: 'rep', note: null, created_at: '2026-12-02T00:00:00Z' };
const open = { ...base, id: 'r1', deck_id: 'd1', deck_title: 'Open deck', reason: 'copyright', status: 'open', deck_unlisted: false };
const done = { ...base, id: 'r2', deck_id: 'd2', deck_title: 'Unlisted deck', reason: 'other', status: 'actioned', deck_unlisted: true };

beforeEach(() => {
  admin.listReports.mockReset().mockResolvedValue([open, done]);
  admin.resolveReport.mockReset().mockResolvedValue(undefined);
  admin.clearUnlist.mockReset().mockResolvedValue(undefined);
});

const renderPanel = () => render(<MemoryRouter><ReportsPanel /></MemoryRouter>);
const row = async (title: string) => (await screen.findByText(title)).closest('li')!;

it('lists open reports first', async () => {
  renderPanel();
  const items = await screen.findAllByRole('listitem');
  expect(items[0]).toHaveTextContent('Open deck');
});

it('dismiss resolves the report and reloads', async () => {
  renderPanel();
  await userEvent.click(within(await row('Open deck')).getByRole('button', { name: 'Dismiss' }));
  expect(admin.resolveReport).toHaveBeenCalledWith('r1', 'dismiss');
  expect(admin.listReports).toHaveBeenCalledTimes(2);
});

it('unlisting asks first', async () => {
  renderPanel();
  const btn = within(await row('Open deck')).getByRole('button', { name: 'Unlist deck' });
  await userEvent.click(btn);
  const dialog = screen.getByRole('alertdialog', { name: 'Unlist this deck?' });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(admin.resolveReport).not.toHaveBeenCalled();
  expect(screen.queryByRole('alertdialog')).toBeNull();
  await userEvent.click(btn);
  await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Unlist deck' }));
  expect(admin.resolveReport).toHaveBeenCalledWith('r1', 'unlist');
});

it('only unlisted decks offer "Allow public again"', async () => {
  renderPanel();
  expect(within(await row('Open deck')).queryByRole('button', { name: 'Allow public again' })).toBeNull();
  await userEvent.click(within(await row('Unlisted deck')).getByRole('button', { name: 'Allow public again' }));
  expect(admin.clearUnlist).toHaveBeenCalledWith('d2');
});
