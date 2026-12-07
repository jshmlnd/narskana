import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';

const session = vi.hoisted(() => ({ current: null as unknown }));
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: session.current } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    },
  },
}));

const me = vi.hoisted(() => ({ current: undefined as unknown }));
vi.mock('./useMe', () => ({ useMe: () => me.current }));

import { RequireAuth } from './RequireAuth';

function tree() {
  return render(
    <MemoryRouter initialEntries={['/decks']}>
      <Routes>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/welcome" element={<p>welcome page</p>} />
        <Route path="/decks" element={<RequireAuth><p>secret</p></RequireAuth>} />
      </Routes>
    </MemoryRouter>,
  );
}

it('redirects to /login when there is no session', async () => {
  session.current = null;
  tree();
  expect(await screen.findByText('login page')).toBeInTheDocument();
  expect(screen.queryByText('secret')).toBeNull();
});

it('renders children when signed in', async () => {
  session.current = { user: { id: 'u1' } };
  tree();
  expect(await screen.findByText('secret')).toBeInTheDocument();
});

it('sends a Google account with no profile to /welcome', async () => {
  session.current = { user: { id: 'u2', app_metadata: { provider: 'google' } } };
  me.current = null;
  tree();
  expect(await screen.findByText('welcome page')).toBeInTheDocument();
});

it('lets a Google account with a profile through', async () => {
  session.current = { user: { id: 'u2', app_metadata: { provider: 'google' } } };
  me.current = { id: 'u2', username: 'gia' };
  tree();
  expect(await screen.findByText('secret')).toBeInTheDocument();
});
