import { useCallback, useEffect, useState } from 'react';
import { createInvite, INVITE_CODE, listInvites, setInviteDisabled, type Invite } from '../../data/admin';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';

const field = 'min-h-tap rounded-xl border border-line bg-bg px-3 focus:border-accent focus:outline-none';

export function InvitesPanel() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [code, setCode] = useState('');
  const [maxUses, setMaxUses] = useState(10);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => listInvites().then(setInvites), []);
  useEffect(() => { load(); }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!INVITE_CODE.test(c)) return setError('Code: 4–32 letters, numbers or dashes.');
    setError(null);
    try {
      await createInvite(c, maxUses);
      setCode('');
      load();
    } catch {
      setError('That code already exists.');
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={create} className="flex flex-wrap items-end gap-2">
        <label className="space-y-1">
          <span className="block text-sm text-muted">New code</span>
          <input className={field} value={code} onChange={(e) => setCode(e.target.value)} placeholder="CLASSMATES" autoCapitalize="characters" />
        </label>
        <label className="space-y-1">
          <span className="block text-sm text-muted">Max uses</span>
          <input className={`${field} w-24`} type="number" min={1} max={1000} value={maxUses} onChange={(e) => setMaxUses(Math.min(1000, Math.max(1, +e.target.value || 1)))} />
        </label>
        <Button>Create</Button>
      </form>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

      {!invites ? <Spinner /> : (
        <ul className="divide-y divide-line rounded-2xl border border-line">
          {invites.map((i) => (
            <li key={i.code} className="flex items-center justify-between gap-3 px-4 py-2">
              <span className={`font-mono ${i.disabled ? 'text-muted line-through' : ''}`}>{i.code}</span>
              <span className="text-sm text-muted">{i.uses}/{i.max_uses} used</span>
              <Button variant="ghost" onClick={async () => { await setInviteDisabled(i.code, !i.disabled); load(); }}>
                {i.disabled ? 'Enable' : 'Disable'}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
