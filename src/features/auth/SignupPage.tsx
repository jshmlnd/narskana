import { GoogleButton } from './GoogleButton';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/Button';
import { AuthLayout, field } from './AuthLayout';

const USERNAME = /^[a-z0-9_]{3,24}$/;

export function SignupPage() {
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '', username: '', invite: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const username = f.username.trim().toLowerCase();
    if (!USERNAME.test(username)) return setError('Username: 3–24 lowercase letters, numbers or _.');
    setBusy(true);
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: f.email,
      password: f.password,
      options: { data: { invite_code: f.invite.trim(), username } },
    });
    setBusy(false);
    // The DB trigger rejects bad invite codes and taken usernames; Supabase reports both generically.
    if (error) return setError(/database error/i.test(error.message) ? "That invite code isn't valid, or the username is taken." : error.message);
    if (!data.session) return setError('Check your email to confirm your account, then log in.');
    nav('/', { replace: true });
  }

  return (
    <AuthLayout title="Create your account">
      <GoogleButton />
      <form className="space-y-3" onSubmit={submit}>
        <input className={field} placeholder="Invite code" required value={f.invite} onChange={set('invite')} autoCapitalize="characters" />
        <input className={field} placeholder="Username" required value={f.username} onChange={set('username')} autoCapitalize="none" />
        <input className={field} type="email" placeholder="Email" autoComplete="email" required value={f.email} onChange={set('email')} />
        <input className={field} type="password" placeholder="Password (8+ characters)" minLength={8} autoComplete="new-password" required value={f.password} onChange={set('password')} />
        {error && <p className="text-sm text-pen">{error}</p>}
        <Button className="w-full" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Already have an account? <Link className="font-bold underline decoration-accent decoration-2" to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
