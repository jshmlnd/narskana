import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ProfileRow } from '../data/types';

// One shared copy of the signed-in profile; every mounted useMe re-renders when it changes.
let cached: Promise<ProfileRow | null | undefined> | null = null;
const listeners = new Set<() => void>();

// undefined = couldn't tell (request failed); null = signed out or truly no profile row. Only null sends OAuth users to /welcome.
async function loadMe(): Promise<ProfileRow | null | undefined> {
  const { data, error } = await supabase.auth.getUser();
  if (error && !data.user) return error.name === 'AuthSessionMissingError' ? null : undefined;
  if (!data.user) return null;
  const { data: profile, error: pErr } = await supabase.from('profiles').select('id, username, display_name, avatar_url, bio, plan, role').eq('id', data.user.id).maybeSingle();
  if (pErr) return undefined;
  return (profile as ProfileRow | null) ?? null;
}

/** Replace the shared profile (after an edit) or drop it so it reloads; all screens update. */
export function refreshMe(profile?: ProfileRow) {
  cached = profile ? Promise.resolve(profile) : null;
  listeners.forEach((l) => l());
}

supabase.auth.onAuthStateChange(() => refreshMe());

/** The signed-in user's profile; undefined while loading. */
export function useMe(): ProfileRow | null | undefined {
  const [me, setMe] = useState<ProfileRow | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const load = () => { (cached ??= loadMe()).then((p) => { if (alive && p !== undefined) setMe(p); }); };
    listeners.add(load);
    load();
    return () => { alive = false; listeners.delete(load); };
  }, []);
  return me;
}
