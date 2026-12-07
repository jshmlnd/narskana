import { PageTitle } from '../../components/PageTitle';
import { useState } from 'react';
import { useMe } from '../../app/useMe';
import { Spinner } from '../../components/Spinner';
import { ReportsPanel } from './ReportsPanel';
import { InvitesPanel } from './InvitesPanel';

export function AdminPage() {
  const me = useMe();
  const [tab, setTab] = useState<'reports' | 'invites'>('reports');
  if (me === undefined) return <Spinner />;
  if (me?.role !== 'admin') return <p className="py-10 text-center text-muted">Not found.</p>; // the database enforces this too

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle text="Admin" className="mb-4" />
      <div className="mb-6 flex gap-2" role="tablist">
        {(['reports', 'invites'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`min-h-tap rounded-sheet px-4 text-sm ${tab === t ? 'bg-accent font-bold text-ink border-2 border-ink' : 'bg-raised text-muted'}`}
          >
            {t === 'reports' ? 'Reports' : 'Invite codes'}
          </button>
        ))}
      </div>
      {tab === 'reports' ? <ReportsPanel /> : <InvitesPanel />}
    </div>
  );
}
