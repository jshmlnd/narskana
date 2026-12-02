import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

vi.mock('./useMe', () => ({ useMe: () => ({ id: 'u1', username: 'ana', role: 'user' }) }));

import { AppShell } from './AppShell';

it('is a website header: logo links home and nav sits at the top', () => {
  render(<MemoryRouter><AppShell /></MemoryRouter>);
  const header = screen.getByRole('banner');
  expect(header).toContainElement(screen.getByRole('link', { name: /NarsKaNa/ }));
  expect(screen.getByRole('link', { name: /NarsKaNa/ })).toHaveAttribute('href', '/');
  expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
});

it('on small screens the links open from a Menu button', async () => {
  render(<MemoryRouter><AppShell /></MemoryRouter>);
  const menu = screen.getByRole('button', { name: 'Menu' });
  expect(menu).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(menu);
  expect(menu).toHaveAttribute('aria-expanded', 'true');
  const mobile = screen.getByRole('navigation', { name: 'Mobile' });
  for (const name of ['Home', 'Library', 'Explore', 'Upload', 'My profile']) {
    expect(mobile).toContainElement(screen.getAllByRole('link', { name })[1] ?? screen.getByRole('link', { name }));
  }
});
