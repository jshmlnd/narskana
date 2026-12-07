import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({ supabase: { rpc, auth: { signOut: vi.fn() } } }));
vi.mock('../../app/useSession', () => ({ useSession: () => ({ user: { id: 'u1' } }) }));
vi.mock('../../app/useMe', () => ({ useMe: () => null, refreshMe: vi.fn() }));

import { FinishSignupPage } from './FinishSignupPage';

function tree() {
  return render(
    <MemoryRouter initialEntries={['/welcome']}>
      <Routes>
        <Route path="/welcome" element={<FinishSignupPage />} />
        <Route path="/" element={<p>home</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

it('claims the invite and goes home', async () => {
  rpc.mockResolvedValueOnce({ error: null });
  tree();
  await userEvent.type(screen.getByPlaceholderText('Invite code'), 'ABC');
  await userEvent.type(screen.getByPlaceholderText('Username'), 'Gia');
  await userEvent.click(screen.getByRole('button', { name: 'Start reviewing' }));
  expect(rpc).toHaveBeenCalledWith('claim_invite', { p_code: 'ABC', p_username: 'gia' });
  expect(await screen.findByText('home')).toBeInTheDocument();
});

it('goes home when an earlier submit already made the profile', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'already_member' } });
  tree();
  await userEvent.type(screen.getByPlaceholderText('Invite code'), 'ABC');
  await userEvent.type(screen.getByPlaceholderText('Username'), 'gia');
  await userEvent.click(screen.getByRole('button', { name: 'Start reviewing' }));
  expect(await screen.findByText('home')).toBeInTheDocument();
});

it('explains a bad invite code', async () => {
  rpc.mockResolvedValueOnce({ error: { message: 'invalid_invite' } });
  tree();
  await userEvent.type(screen.getByPlaceholderText('Invite code'), 'NOPE');
  await userEvent.type(screen.getByPlaceholderText('Username'), 'gia');
  await userEvent.click(screen.getByRole('button', { name: 'Start reviewing' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("isn't valid");
});
