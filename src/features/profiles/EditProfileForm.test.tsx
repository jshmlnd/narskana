import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../../data/api';
import type { ProfileRow } from '../../data/types';

const profiles = vi.hoisted(() => ({ updateMyProfile: vi.fn(), uploadAvatar: vi.fn() }));
vi.mock('../../data/profiles', () => profiles);
vi.mock('../../data/api', async (orig) => ({ ...(await orig<typeof import('../../data/api')>()), callFunction: vi.fn() }));

import { EditProfileForm } from './EditProfileForm';

const me: ProfileRow = { id: 'u1', username: 'ana', display_name: null, avatar_url: null, bio: null, plan: 'free', role: 'user' };

beforeEach(() => {
  profiles.updateMyProfile.mockReset().mockImplementation(async (p) => ({ ...me, ...p }));
  profiles.uploadAvatar.mockReset();
});

async function fill(username: string) {
  const u = screen.getByLabelText('Username');
  await userEvent.clear(u);
  await userEvent.type(u, username);
}

it('rejects a username with spaces or capitals', async () => {
  render(<EditProfileForm profile={me} onSaved={() => {}} />);
  await fill('Bad Name');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(screen.getByText('Username: 3–24 lowercase letters, numbers or _.')).toBeInTheDocument();
  expect(profiles.updateMyProfile).not.toHaveBeenCalled();
});

it('explains a taken username', async () => {
  profiles.updateMyProfile.mockRejectedValue(new ApiError(0, 'username_taken'));
  render(<EditProfileForm profile={me} onSaved={() => {}} />);
  await fill('taken_name');
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(await screen.findByText('That username is taken.')).toBeInTheDocument();
});

it('explains a bad avatar image', async () => {
  profiles.uploadAvatar.mockRejectedValue(new ApiError(0, 'bad_image'));
  render(<EditProfileForm profile={me} onSaved={() => {}} />);
  await userEvent.upload(screen.getByLabelText('Change photo'), new File(['x'], 'a.png', { type: 'image/png' }));
  expect(await screen.findByText('Use a PNG, JPEG or WebP image under 2 MB.')).toBeInTheDocument();
});

it('saves the edited fields', async () => {
  const onSaved = vi.fn();
  render(<EditProfileForm profile={me} onSaved={onSaved} />);
  await fill('new_name');
  await userEvent.type(screen.getByLabelText('Display name'), 'Ana');
  await userEvent.type(screen.getByLabelText('Bio'), 'hi');
  expect(screen.getByText('2/280')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  expect(profiles.updateMyProfile).toHaveBeenCalledWith({ username: 'new_name', display_name: 'Ana', bio: 'hi' });
  expect(onSaved).toHaveBeenCalled();
});
