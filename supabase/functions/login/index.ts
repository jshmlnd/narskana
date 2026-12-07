import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, type LoginDeps } from './handler.ts';
import { handleOptions, json } from '../_shared/http.ts';

const url = Deno.env.get('SUPABASE_URL')!;
const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const deps: LoginDeps = {
  async emailForUsername(username) {
    const { data: profile } = await admin.from('profiles').select('id').eq('username', username).maybeSingle();
    if (!profile) return null;
    const { data } = await admin.auth.admin.getUserById(profile.id);
    return data.user?.email ?? null;
  },
  async signIn(email, password) {
    // A fresh client per request so no session is shared between users.
    const anon = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await anon.auth.signInWithPassword({ email, password });
    return error || !data.session ? null : data.session;
  },
};

Deno.serve(async (req) => {
  try {
    return handleOptions(req) ?? (await handle(req, deps));
  } catch (e) {
    console.error(e);
    return json(500, { error: 'server_error' });
  }
});
