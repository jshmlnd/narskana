import { useCallback, useEffect, useState } from 'react';
import { createInvite, INVITE_CODE, listInvites, makeInviteCode, setInviteDisabled, type Invite } from '../../data/admin';
import { toast } from '../../components/Toaster';
import { Button } from '../../components/Button';
import { Spinner } from '../../components/Spinner';

const field = 'min-h-tap rounded-sheet border border-ink/50 bg-surface px-3 focus:border-ink focus:outline-none';

export function InvitesPanel() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [code, setCode] = useState(makeInviteCode);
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
      toast(`Invite ${c} created.`);
      setCode(makeInviteCode());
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
          <input className={`${field} font-mark`} value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" />
        </label>
        <Button type="button" variant="ghost" onClick={() => setCode(makeInviteCode())}>New code</Button>
        <label className="space-y-1">
          <span className="block text-sm text-muted">Max uses</span>
          <input className={`${field} w-24`} type="number" min={1} max={1000} value={maxUses} onChange={(e) => setMaxUses(Math.min(1000, Math.max(1, +e.target.value || 1)))} />
        </label>
        <Button>Create</Button>
      </form>
      {error && <p className="text-sm text-pen" role="alert">{error}</p>}

      {!invites ? <Spinner /> : (
        <ul className="divide-y divide-line rounded-sheet border border-line">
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
