import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { Toaster, toast } from './Toaster';

it('shows a toast, lets you dismiss it, and announces errors as alerts', async () => {
  render(<Toaster />);
  act(() => toast('Card saved.'));
  expect(screen.getByRole('status')).toHaveTextContent('Card saved.');
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByRole('status')).toBeNull();
  act(() => toast('No network.', 'error'));
  expect(screen.getByRole('alert')).toHaveTextContent('No network.');
});

it('disappears on its own and keeps at most three', () => {
  vi.useFakeTimers();
  render(<Toaster />);
  act(() => { for (const m of ['a', 'b', 'c', 'd']) toast(m); });
  expect(screen.getAllByRole('status').map((e) => e.querySelector('p')!.textContent)).toEqual(['b', 'c', 'd']);
  act(() => vi.advanceTimersByTime(3100));
  expect(screen.queryAllByRole('status')).toHaveLength(0);
  vi.useRealTimers();
});
