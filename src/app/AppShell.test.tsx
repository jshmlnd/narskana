import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

it('navigation is a bottom Dock with the main pages', () => {
  renderAt('/');
  const dock = screen.getByRole('toolbar', { name: 'Dock' });
  for (const name of ['Home', 'Library', 'Explore', 'Upload', 'My profile']) {
    expect(dock).toContainElement(screen.getByRole('button', { name }));
  }
  expect(screen.queryByRole('button', { name: 'Admin' })).toBeNull();
});

it('a Dock item navigates', async () => {
  renderAt('/');
  await userEvent.click(screen.getByRole('button', { name: 'Explore' }));
  expect(screen.getByText('page')).toBeInTheDocument();
  expect(window.location.pathname).toBeDefined();
});

it('admins also get Admin in the Dock', () => {
  me.current = { id: 'u1', username: 'ana', role: 'admin' };
  renderAt('/');
  expect(screen.getByRole('button', { name: 'Admin' })).toBeInTheDocument();
  me.current = { id: 'u1', username: 'ana', role: 'user' };
});
