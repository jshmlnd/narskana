import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { CardEditor } from './CardEditor';

it('requires at least 2 choices for a multiple-choice card', async () => {
  const onSave = vi.fn();
  render(<CardEditor initial={{ type: 'mcq', stem: 'Q?', choices: ['Only one'], correct_index: 0 }} onSave={onSave} onCancel={() => {}} />);
  expect(screen.getByText('Add at least 2 choices')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
});

it('allows at most 6 choices', () => {
  render(<CardEditor initial={{ type: 'mcq', stem: 'Q?', choices: ['a', 'b', 'c', 'd', 'e', 'f'], correct_index: 0 }} onSave={() => {}} onCancel={() => {}} />);
  expect(screen.queryByRole('button', { name: 'Add choice' })).toBeNull();
});

it('a basic card needs both front and back', async () => {
  const onSave = vi.fn();
  render(<CardEditor initial={{ type: 'basic', front: 'Front', back: '' }} onSave={onSave} onCancel={() => {}} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Back'), 'Answer');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ type: 'basic', front: 'Front', back: 'Answer' }));
});

it('saves the chosen correct answer for a multiple-choice card', async () => {
  const onSave = vi.fn();
  render(<CardEditor initial={{ type: 'mcq', stem: 'Q?', choices: ['a', 'b'], correct_index: 0 }} onSave={onSave} onCancel={() => {}} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Choice B is correct' }));
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ correct_index: 1, choices: ['a', 'b'] }));
});
