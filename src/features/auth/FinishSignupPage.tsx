import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { refreshMe, useMe } from '../../app/useMe';
import { useSession } from '../../app/useSession';
import { Button } from '../../components/Button';
import { AuthLayout, field } from './AuthLayout';

const USERNAME = /^[a-z0-9_]{3,24}$/;
const ERRORS: Record<string, string> = {
  invalid_invite: "That invite code isn't valid or has been used up.",
  username_taken: 'That username is taken. Try another.',
};

/** After a Google sign-in, a new account needs an invite code and a username before it can use the app. */
export function FinishSignupPage() {
  const nav = useNavigate();
  const session = useSession();
  const me = useMe();
  const [f, setF] = useState({ invite: '', username: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (session === null) return <Navigate to="/login" replace />;
  if (me) return <Navigate to="/" replace />;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const username = f.username.trim().toLowerCase();
    if (!USERNAME.test(username)) return setError('Username: 3–24 lowercase letters, numbers or _.');
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('claim_invite', { p_code: f.invite.trim(), p_username: username });
    setBusy(false);
    // already_member: an earlier submit went through, so just carry on.
    if (error && !error.message.includes('already_member')) return setError(Object.entries(ERRORS).find(([k]) => error.message.includes(k))?.[1] ?? error.message);
    refreshMe();
    nav('/', { replace: true });
  }

  return (
    <AuthLayout title="One more step">
      <p className="mb-4 text-sm text-muted">NarsKaNa is invite-only for now. Enter your invite code and pick a username.</p>
      <form className="space-y-3" onSubmit={submit}>
        <input className={field} placeholder="Invite code" required value={f.invite} onChange={(e) => setF({ ...f, invite: e.target.value })} autoCapitalize="characters" />
        <input className={field} placeholder="Username" required value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} autoCapitalize="none" />
        {error && <p className="text-sm text-pen" role="alert">{error}</p>}
        <Button className="w-full" disabled={busy}>{busy ? 'Saving…' : 'Start reviewing'}</Button>
      </form>
      <button type="button" className="mt-4 w-full min-h-tap text-sm text-muted underline" onClick={async () => { await supabase.auth.signOut(); nav('/login', { replace: true }); }}>
        Use a different account
      </button>
    </AuthLayout>
  );
}
