/** Public URL for an avatar path stored in profiles.avatar_url ("<user id>/avatar-<n>.<ext>"). */
export function avatarSrc(path: string): string {
  return `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}
