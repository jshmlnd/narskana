import { useEffect, useState } from 'react';
import { useOnline } from './useOnline';
import { currentUserId } from '../data/session';
import { pending } from '../lib/offline/queue';

export function OfflineBanner() {
  const online = useOnline();
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    if (online) return;
    const check = () => currentUserId().then(pending).then((q) => setWaiting(q.length)).catch(() => setWaiting(0));
    check();
    const t = setInterval(check, 5000); // reviews keep queuing while offline
    return () => clearInterval(t);
  }, [online]);

  if (online) return null;
  return (
    <div className="border-b border-amber-400/30 bg-amber-400/10 px-4 py-2 text-center text-sm text-amber-200" role="status">
      You're offline. Studying still works; your progress syncs when you're back.
      {waiting > 0 && <span className="ml-1">({waiting} waiting to sync)</span>}
    </div>
  );
}
