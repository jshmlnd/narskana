import { useState } from 'react';
import { GoogleIcon } from '@hugeicons/core-free-icons';
import { supabase } from '../../lib/supabase';
import { buttonClass } from '../../components/Button';
import { Icon } from '../../components/Icon';

/** Google sign-in. New Google accounts land on /welcome to enter an invite code before anything else. */
export function GoogleButton() {
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } } });
    if (error) setError(error.message);
  }
  return (
    <>
      <button type="button" onClick={go} className={buttonClass('ghost', 'w-full gap-2')}>
        <Icon icon={GoogleIcon} size={20} />
        Continue with Google
      </button>
      {error && <p className="mt-2 text-sm text-pen">{error}</p>}
      <p className="my-4 flex items-center gap-3 font-mark text-xs text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">or with email</p>
    </>
  );
}
