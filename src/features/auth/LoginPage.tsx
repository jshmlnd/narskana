import { GoogleButton } from './GoogleButton';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/Button';
import { ApiError, callFunction } from '../../data/api';
import { AuthLayout, field } from './AuthLayout';

export function LoginPage() {
  const nav = useNavigate();
  const from = (useLocation().state as { from?: { pathname: string } } | null)?.from?.pathname ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const id = email.trim();
    let failed: string | null = null;
    if (id.includes('@')) {
      const { error } = await supabase.auth.signInWithPassword({ email: id, password });
      if (error) failed = 'Wrong email or password.';
    } else {
      // Usernames are resolved server-side so nobody can look up a classmate's email.
      try {
        const s = await callFunction<{ access_token: string; refresh_token: string }>('login', { username: id, password });
        const { error } = await supabase.auth.setSession(s);
        if (error) failed = "Couldn't sign you in. Try again.";
      } catch (err) {
        failed = err instanceof ApiError && err.code === 'invalid_credentials' ? 'Wrong username or password.' : "Couldn't reach NarsKaNa. Check your connection.";
      }
    }
    setBusy(false);
    if (failed) return setError(failed);
    nav(from, { replace: true });
  }

  return (
    <AuthLayout title="Log in">
      <GoogleButton />
      <form className="space-y-3" onSubmit={submit}>
        <input className={field} type="text" placeholder="Email or username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className={field} type="password" placeholder="Password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-sm text-pen">{error}</p>}
        <Button className="w-full" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</Button>
      </form>
      <p className="mt-4 text-center text-sm text-muted">
        Have an invite code? <Link className="font-bold underline decoration-accent decoration-2" to="/signup">Sign up</Link>
      </p>
    </AuthLayout>
  );
}
