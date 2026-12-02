const upload = vi.hoisted(() => vi.fn());
const orFilter = vi.hoisted(() => vi.fn());
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({ select: () => ({ or: (f: string) => { orFilter(f); return { limit: () => Promise.resolve({ data: [], error: null }) }; } }) }),
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'uid1' } } }) },
    storage: { from: () => ({ upload, getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

import { searchProfiles, uploadAvatar } from './profiles';

beforeEach(() => upload.mockReset().mockResolvedValue({ error: null }));

const file = (bytes: number, type: string, name = 'a') => new File([new Uint8Array(bytes)], name, { type });

it('rejects images over 2 MB without uploading', async () => {
  await expect(uploadAvatar(file(3 * 1024 * 1024, 'image/png'))).rejects.toMatchObject({ code: 'bad_image' });
  expect(upload).not.toHaveBeenCalled();
});

it('rejects other image types without uploading', async () => {
  await expect(uploadAvatar(file(10_000, 'image/gif'))).rejects.toMatchObject({ code: 'bad_image' });
  expect(upload).not.toHaveBeenCalled();
});

it('uploads into the user folder', async () => {
  await uploadAvatar(file(10_000, 'image/png'));
  expect(upload.mock.calls[0][0]).toMatch(/^uid1\/avatar-\d+\.png$/);
});

it('people search text cannot add filter conditions', async () => {
  await searchProfiles('ana,role.eq.admin)');
  const f: string = orFilter.mock.calls[0][0];
  expect(f.split(',')).toHaveLength(2); // exactly the two intended conditions
  expect(f).not.toContain(')');
});

it('stores the avatar as a path in the user folder, not a full URL', async () => {
  const path = await uploadAvatar(file(10_000, 'image/webp'));
  expect(path).toMatch(/^uid1\/avatar-\d+\.webp$/);
});
