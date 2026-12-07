import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

const me = vi.hoisted(() => ({ current: { id: 'u1', username: 'ana', role: 'user' } as { id: string; username: string; role: string } }));
vi.mock('./useMe', () => ({ useMe: () => me.current }));

import { AppShell } from './AppShell';

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="*" element={<p>page</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

it('the header logo links home', () => {
  renderAt('/decks');
  expect(screen.getByRole('banner')).toContainElement(screen.getByRole('link', { name: /NarsKaNa/ }));
});

it('navigation is a bottom tab bar with the main pages', () => {
  renderAt('/');
  const nav = screen.getByRole('navigation', { name: 'Main' });
  for (const name of ['Home', 'Library', 'Explore', 'Upload', 'Me']) {
    expect(nav).toContainElement(screen.getByRole('link', { name }));
  }
  expect(screen.queryByRole('link', { name: 'Admin' })).toBeNull();
});

it('the current page is marked', () => {
  renderAt('/decks');
  expect(screen.getByRole('link', { name: 'Library' })).toHaveAttribute('aria-current', 'page');
});

it('admins also get Admin', () => {
  me.current = { id: 'u1', username: 'ana', role: 'admin' };
  renderAt('/');
  expect(screen.getByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  me.current = { id: 'u1', username: 'ana', role: 'user' };
});
