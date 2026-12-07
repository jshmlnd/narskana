import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';

const updateUser = vi.hoisted(() => vi.fn());
vi.mock('../../lib/supabase', () => ({ supabase: { auth: { updateUser } } }));
vi.mock('../../components/Toaster', () => ({ toast: vi.fn() }));

import { SetPasswordForm } from './SetPasswordForm';

beforeEach(() => updateUser.mockReset());

async function fill(a: string, b: string) {
  await userEvent.type(screen.getByLabelText('New password'), a);
  await userEvent.type(screen.getByLabelText('Confirm password'), b);
  await userEvent.click(screen.getByRole('button', { name: 'Save password' }));
}

it('saves a matching password and closes', async () => {
  updateUser.mockResolvedValue({ error: null });
  const onDone = vi.fn();
  render(<SetPasswordForm username="gia" onDone={onDone} />);
  expect(screen.getByText('@gia')).toBeInTheDocument();
  await fill('longenough1', 'longenough1');
  expect(updateUser).toHaveBeenCalledWith({ password: 'longenough1' });
  expect(onDone).toHaveBeenCalled();
});

it('catches a mismatch before saving', async () => {
  render(<SetPasswordForm username="gia" onDone={() => {}} />);
  await fill('longenough1', 'longenough2');
  expect(screen.getByRole('alert')).toHaveTextContent("don't match");
  expect(updateUser).not.toHaveBeenCalled();
});

it('explains a rejected password and stays open', async () => {
  updateUser.mockResolvedValue({ error: { message: 'Password is known to be weak and easy to guess' } });
  const onDone = vi.fn();
  render(<SetPasswordForm username="gia" onDone={onDone} />);
  await fill('password123', 'password123');
  expect(await screen.findByRole('alert')).toHaveTextContent('too easy to guess');
  expect(onDone).not.toHaveBeenCalled();
});
