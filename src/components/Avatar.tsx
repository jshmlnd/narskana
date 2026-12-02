import type { ProfileRow } from '../data/types';
import { avatarSrc } from '../lib/avatarSrc';

export function Avatar({ profile, size = 40 }: { profile: Pick<ProfileRow, 'username' | 'display_name' | 'avatar_url'>; size?: number }) {
  const style = { width: size, height: size };
  if (profile.avatar_url) return <img src={avatarSrc(profile.avatar_url)} alt="" style={style} className="shrink-0 rounded-full object-cover" />;
  const initial = (profile.display_name || profile.username).charAt(0).toUpperCase();
  return (
    <span aria-hidden style={{ ...style, fontSize: size * 0.45 }} className="flex shrink-0 items-center justify-center rounded-full bg-accent font-bold text-white">
      {initial}
    </span>
  );
}
