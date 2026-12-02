import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { ProfileRow } from '../data/types';

let cached: Promise<ProfileRow | null> | null = null;

async function loadMe(): Promise<ProfileRow | null> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase.from('profiles').select('id, username, display_name, avatar_url, bio, plan, role').eq('id', data.user.id).maybeSingle();
  return (profile as ProfileRow | null) ?? null;
}

supabase.auth.onAuthStateChange(() => { cached = null; });

/** Clears the cached profile, e.g. after editing it. */
export function refreshMe() {
  cached = null;
}

/** The signed-in user's profile; undefined while loading. */
export function useMe(): ProfileRow | null | undefined {
  const [me, setMe] = useState<ProfileRow | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    (cached ??= loadMe()).then((p) => alive && setMe(p));
    return () => { alive = false; };
  }, []);
  return me;
}
