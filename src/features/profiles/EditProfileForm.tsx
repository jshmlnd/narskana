import { useState } from 'react';
import { ApiError } from '../../data/api';
import { updateMyProfile, uploadAvatar } from '../../data/profiles';
import type { ProfileRow } from '../../data/types';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';

const USERNAME = /^[a-z0-9_]{3,24}$/;
const field = 'w-full min-h-tap rounded-sheet border border-ink/50 bg-surface px-3 focus:border-ink focus:outline-none';

export function EditProfileForm({ profile, onSaved }: { profile: ProfileRow; onSaved(p: ProfileRow): void }) {
  const [username, setUsername] = useState(profile.username);
  const [displayName, setDisplayName] = useState(profile.display_name ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      setAvatarUrl(await uploadAvatar(file));
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'bad_image' ? 'Use a PNG, JPEG or WebP image under 2 MB.' : "Couldn't upload that photo.");
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    if (!USERNAME.test(u)) return setError('Username: 3–24 lowercase letters, numbers or _.');
    setBusy(true);
    setError(null);
    try {
      const patch = {
        username: u,
        display_name: displayName.trim() || null,
        bio: bio.trim() || null,
        ...(avatarUrl !== profile.avatar_url ? { avatar_url: avatarUrl } : {}),
      };
      onSaved(await updateMyProfile(patch));
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'username_taken' ? 'That username is taken.' : "Couldn't save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="flex items-center gap-4">
        <Avatar profile={{ username: profile.username, display_name: displayName, avatar_url: avatarUrl }} size={64} />
        <label className="inline-flex min-h-tap cursor-pointer items-center rounded-sheet bg-raised px-4 text-sm">
          Change photo
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-label="Change photo" onChange={(e) => pickPhoto(e.target.files?.[0])} />
        </label>
      </div>
      <label className="block space-y-1">
        <span className="text-sm text-muted">Display name</span>
        <input className={field} aria-label="Display name" maxLength={50} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-muted">Username</span>
        <input className={field} aria-label="Username" autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-muted">Bio</span>
        <textarea className={`${field} py-2`} aria-label="Bio" rows={3} maxLength={280} value={bio} onChange={(e) => setBio(e.target.value)} />
        <span className="block text-right text-xs text-muted">{bio.length}/280</span>
      </label>
      {error && <p className="text-sm text-pen" role="alert">{error}</p>}
      <Button disabled={busy}>Save</Button>
    </form>
  );
}
