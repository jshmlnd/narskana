import { useEffect } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Compass01Icon, Home01Icon, LibraryIcon, Shield01Icon, Upload01Icon, UserCircleIcon } from '@hugeicons/core-free-icons';
import { Icon } from '../components/Icon';
import { useMe } from './useMe';
import { useOnline } from './useOnline';
import { OfflineBanner } from './OfflineBanner';
import { syncPendingReviews } from '../data/reviews';

const today = () => new Date().toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric', month: 'short' });

/** Handout layout: typewriter masthead over a dashed rule, and a paper tab bar where the current page is highlighted. */
export function AppShell() {
  const me = useMe();
  const online = useOnline();
  // Upload reviews made offline when the site opens and whenever the connection returns.
  useEffect(() => { if (online) syncPendingReviews().catch(() => {}); }, [online]);

  const links = [
    { to: '/', label: 'Home', icon: Home01Icon },
    { to: '/decks', label: 'Library', icon: LibraryIcon },
    { to: '/upload', label: 'Upload', icon: Upload01Icon },
    { to: '/explore', label: 'Explore', icon: Compass01Icon },
    ...(me ? [{ to: `/u/${me.username}`, label: 'Me', icon: UserCircleIcon }] : []),
    ...(me?.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: Shield01Icon }] : []),
  ];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-dashed border-muted/60 bg-bg">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4">
          <Link to="/" className="inline-flex min-h-tap items-center font-mark text-[22px] font-bold tracking-tight">
            <span className="hl">NarsKaNa</span>
          </Link>
          <span className="ml-auto font-mark text-sm text-muted">{today()}</span>
        </div>
      </header>
      <OfflineBanner />
      {/* Bottom padding keeps page content clear of the tab bar. */}
      <main className="mx-auto max-w-3xl px-4 pb-28 pt-6 lg:pt-10">
        <Outlet />
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-dashed border-muted/60 bg-bg pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-3xl justify-around">
          {links.map((l) => (
            <li key={l.to}>
              <NavLink
                to={l.to}
                end={l.to === '/'}
                className={({ isActive }) =>
                  `flex min-h-[56px] min-w-[56px] flex-col items-center justify-center gap-0.5 px-2 font-mark text-xs font-bold ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon icon={l.icon} size={22} />
                    <span className={isActive ? 'hl swipe-in' : ''}>{l.label}</span>
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
