import { NavLink, Outlet } from 'react-router-dom';
import { useMe } from './useMe';

const link = ({ isActive }: { isActive: boolean }) =>
  `flex min-h-tap min-w-tap items-center gap-3 rounded-xl px-3 ${isActive ? 'text-accent bg-accent-soft' : 'text-muted hover:text-zinc-100'}`;

export function AppShell() {
  const me = useMe();
  const items = [
    { to: '/', label: 'Home', icon: '⌂' },
    { to: '/decks', label: 'Library', icon: '▤' },
    { to: '/explore', label: 'Explore', icon: '⌕' },
    { to: '/upload', label: 'Upload', icon: '⇪' },
    ...(me ? [{ to: `/u/${me.username}`, label: 'Me', icon: '◉' }] : []),
  ];
  const sideOnly = me?.role === 'admin' ? [{ to: '/admin', label: 'Admin', icon: '⚑' }] : [];
  return (
    <div className="min-h-screen lg:flex">
      <nav className="hidden lg:flex lg:w-56 lg:flex-col lg:gap-1 lg:border-r lg:border-line lg:p-4">
        <p className="mb-4 px-3 text-xl font-bold">
          Nars<span className="text-accent">KaNa</span>
        </p>
        {[...items, ...sideOnly].map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={link}>
            <span aria-hidden>{i.icon}</span>
            {i.label}
          </NavLink>
        ))}
      </nav>
      <main className="flex-1 px-4 pb-24 pt-4 lg:pb-8 lg:pt-8 lg:px-8">
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 flex justify-around border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {items.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.to === '/'} className={({ isActive }) => `${link({ isActive })} flex-col justify-center gap-0 py-2 text-xs`}>
            <span aria-hidden className="text-lg">{i.icon}</span>
            {i.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
