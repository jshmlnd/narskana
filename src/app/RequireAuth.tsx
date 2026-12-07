import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from './useSession';
import { useMe } from './useMe';

/** Signed-in only. A Google account with no profile yet goes to /welcome to claim an invite first. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const session = useSession();
  const me = useMe();
  const location = useLocation();
  if (session === undefined) return null;
  if (!session) return <Navigate to="/login" replace state={{ from: location }} />;
  // Email accounts always get a profile at sign-up; only OAuth ones can be missing it. Offline, the profile can't load, so don't guess.
  const oauth = (session.user.app_metadata?.provider ?? 'email') !== 'email';
  if (oauth && me === null && navigator.onLine) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}
