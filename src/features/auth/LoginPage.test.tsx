import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';

const auth = vi.hoisted(() => ({ signInWithPassword: vi.fn(), setSession: vi.fn(), signInWithOAuth: vi.fn() }));
const api = vi.hoisted(() => ({ callFunction: vi.fn() }));
vi.mock('../../lib/supabase', () => ({ supabase: { auth } }));
vi.mock('../../data/api', async (orig) => ({ ...(await orig<typeof import('../../data/api')>()), callFunction: api.callFunction }));

import { LoginPage } from './LoginPage';
import { ApiError } from '../../data/api';

function tree() {
  return render(
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<p>home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

async function login(id: string, pw = 'pw') {
  await userEvent.type(screen.getByPlaceholderText('Email or username'), id);
  await userEvent.type(screen.getByPlaceholderText('Password'), pw);
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
}

beforeEach(() => { vi.clearAllMocks(); });

it('signs in with a username through the server and keeps the session', async () => {
  api.callFunction.mockResolvedValue({ access_token: 'a', refresh_token: 'r' });
  auth.setSession.mockResolvedValue({ error: null });
  tree();
  await login('zjkm666');
  expect(api.callFunction).toHaveBeenCalledWith('login', { username: 'zjkm666', password: 'pw' });
  expect(auth.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
  expect(auth.signInWithPassword).not.toHaveBeenCalled();
  expect(await screen.findByText('home')).toBeInTheDocument();
});

it('still signs in with an email directly', async () => {
  auth.signInWithPassword.mockResolvedValue({ error: null });
  tree();
  await login('gia@x.com');
  expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'gia@x.com', password: 'pw' });
  expect(api.callFunction).not.toHaveBeenCalled();
});

it('says wrong username or password', async () => {
  api.callFunction.mockRejectedValue(new ApiError(400, 'invalid_credentials'));
  tree();
  await login('nobody');
  expect(await screen.findByText('Wrong username or password.')).toBeInTheDocument();
});
