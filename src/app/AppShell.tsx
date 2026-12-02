import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { HugeiconsIcon } from '@hugeicons/react';
import { Compass01Icon, Home01Icon, LibraryIcon, Shield01Icon, Upload01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import Dock from '../components/reactbits/Dock';
import { useEffect } from 'react';
import { useMe } from './useMe';
import { useOnline } from './useOnline';
import { OfflineBanner } from './OfflineBanner';
import { syncPendingReviews } from '../data/reviews';

const isActive = (pathname: string, to: string) => (to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`));

/** Website layout: a slim header with the logo, and a React Bits Dock as the bottom navigation. */
export function AppShell() {
  const me = useMe();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const online = useOnline();
  // Upload reviews made offline when the site opens and whenever the connection returns.
  useEffect(() => { if (online) syncPendingReviews().catch(() => {}); }, [online]);

  const links = [
    { to: '/', label: 'Home', icon: Home01Icon },
    { to: '/decks', label: 'Library', icon: LibraryIcon },
    { to: '/explore', label: 'Explore', icon: Compass01Icon },
    { to: '/upload', label: 'Upload', icon: Upload01Icon },
    ...(me ? [{ to: `/u/${me.username}`, label: 'My profile', icon: UserCircleIcon }] : []),
    ...(me?.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: Shield01Icon }] : []),
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center px-4">
          <Link to="/" className="inline-flex min-h-tap items-center text-xl font-extrabold tracking-tight">
            Nars<span className="text-accent">KaNa</span>
          </Link>
          {me && <Link to={`/u/${me.username}`} className="ml-auto inline-flex min-h-tap items-center text-sm text-muted hover:text-zinc-100">@{me.username}</Link>}
        </div>
      </header>
      <OfflineBanner />
      {/* Bottom padding keeps page content clear of the Dock. */}
      <main className="mx-auto max-w-6xl px-4 pb-32 pt-6 lg:pt-8">
        <Outlet />
      </main>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="pointer-events-auto relative h-[72px] w-full max-w-md">
          <Dock
            theme="dark"
            accentColor="#ec4899"
            baseItemSize={48}
            magnification={64}
            showIndicators
            items={links.map((l) => ({
              label: l.label,
              active: isActive(pathname, l.to),
              icon: <HugeiconsIcon icon={l.icon} size={24} color={isActive(pathname, l.to) ? '#ec4899' : '#e4e4e7'} />,
              onClick: () => nav(l.to),
            }))}
          />
        </div>
      </div>
    </div>
  );
}
