import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useMe } from './useMe';

const desktopLink = ({ isActive }: { isActive: boolean }) =>
  `inline-flex min-h-tap items-center rounded-lg px-3 text-sm font-medium ${isActive ? 'text-accent' : 'text-muted hover:text-zinc-100'}`;
const mobileLink = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-tap items-center rounded-lg px-3 ${isActive ? 'bg-accent-soft text-accent' : 'text-zinc-200 hover:bg-raised'}`;

/** Website layout: a top header with the logo and links; on small screens the links fold into a Menu. */
export function AppShell() {
  const me = useMe();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { to: '/', label: 'Home' },
    { to: '/decks', label: 'Library' },
    { to: '/explore', label: 'Explore' },
    { to: '/upload', label: 'Upload' },
    ...(me?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
  ];
  const profile = me ? { to: `/u/${me.username}`, label: 'My profile' } : null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4">
          <Link to="/" className="text-xl font-extrabold tracking-tight">
            Nars<span className="text-accent">KaNa</span>
          </Link>
          <nav aria-label="Main" className="ml-4 hidden flex-1 items-center gap-1 md:flex">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={desktopLink}>{l.label}</NavLink>
            ))}
          </nav>
          {profile && (
            <NavLink to={profile.to} className={`${desktopLink({ isActive: false })} ml-auto hidden md:inline-flex`}>
              @{me!.username}
            </NavLink>
          )}
          <button
            type="button"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((o) => !o)}
            className="ml-auto inline-flex min-h-tap min-w-tap items-center justify-center rounded-lg text-zinc-200 md:hidden"
          >
            <span className="sr-only">Menu</span>
            <span aria-hidden className="text-2xl leading-none">{open ? '×' : '≡'}</span>
          </button>
        </div>
        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="border-t border-line px-4 py-2 md:hidden">
            {[...links, ...(profile ? [profile] : [])].map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'} className={mobileLink}>{l.label}</NavLink>
            ))}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 pb-12 pt-6 lg:pt-8">
        <Outlet />
      </main>
    </div>
  );
}
