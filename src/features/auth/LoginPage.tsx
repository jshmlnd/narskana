import { GoogleButton } from './GoogleButton';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/Button';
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
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setError('Wrong email or password.');
    nav(from, { replace: true });
  }

  return (
    <AuthLayout title="Log in">
      <GoogleButton />
      <form className="space-y-3" onSubmit={submit}>
        <input className={field} type="email" placeholder="Email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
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
