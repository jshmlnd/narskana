import { useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Button } from '../../components/Button';
import { toast } from '../../components/Toaster';

const field = 'w-full min-h-tap rounded-sheet border border-ink/50 bg-surface px-3 focus:border-ink focus:outline-none';

/**
 * Adds a password to the signed-in account (or changes it). Google-only accounts need this
 * before they can log in with their username.
 */
export function SetPasswordForm({ username, onDone }: { username: string; onDone(): void }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('Use at least 8 characters.');
    if (password !== confirm) return setError("The two passwords don't match.");
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      return setError(
        /different from the old/i.test(error.message) ? "That's already your password." :
        /weak|pwned|short/i.test(error.message) ? 'That password is too easy to guess. Try a longer one.' :
        /reauthenticat|recent/i.test(error.message) ? 'For safety, log out and back in, then set your password.' :
        "Couldn't save your password. Try again.",
      );
    }
    toast(`Password set. You can now log in with @${username} or your email.`);
    onDone();
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div>
        <h2 className="font-bold">Set a password</h2>
        <p className="mt-1 text-sm text-muted">
          Then you can log in with <span className="font-mark text-ink">@{username}</span> or your email, not just Google.
        </p>
      </div>
      {/* Hidden username field so password managers save the pair under the right account. */}
      <input type="text" name="username" autoComplete="username" value={username} readOnly hidden />
      <label className="block space-y-1">
        <span className="text-sm text-muted">New password (8+ characters)</span>
        <input className={field} type="password" aria-label="New password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      <label className="block space-y-1">
        <span className="text-sm text-muted">Type it again</span>
        <input className={field} type="password" aria-label="Confirm password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </label>
      {error && <p className="text-sm text-pen" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy}>{busy ? 'Saving…' : 'Save password'}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}
