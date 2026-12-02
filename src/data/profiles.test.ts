const upload = vi.hoisted(() => vi.fn());
vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: { getUser: () => Promise.resolve({ data: { user: { id: 'uid1' } } }) },
    storage: { from: () => ({ upload, getPublicUrl: (p: string) => ({ data: { publicUrl: `https://cdn/${p}` } }) }) },
  },
}));

import { uploadAvatar } from './profiles';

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

it('uploads into the user folder and returns the public URL', async () => {
  const url = await uploadAvatar(file(10_000, 'image/png'));
  expect(upload.mock.calls[0][0]).toMatch(/^uid1\/avatar-\d+\.png$/);
  expect(url).toMatch(/^https:\/\/cdn\/uid1\/avatar-\d+\.png$/);
});
