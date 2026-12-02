import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ProfileRow } from '../data/types';

// One shared copy of the signed-in profile; every mounted useMe re-renders when it changes.
let cached: Promise<ProfileRow | null> | null = null;
const listeners = new Set<() => void>();

async function loadMe(): Promise<ProfileRow | null> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from('profiles').select('id, username, display_name, avatar_url, bio, plan, role').eq('id', data.user.id).maybeSingle();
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
    const load = () => { (cached ??= loadMe()).then((p) => alive && setMe(p)); };
    listeners.add(load);
    load();
    return () => { alive = false; listeners.delete(load); };
  }, []);
  return me;
}
