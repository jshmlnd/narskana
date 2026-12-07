import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Icon } from './Icon';

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="-ml-1 inline-flex min-h-tap items-center gap-1 pr-3 font-mark text-sm text-muted hover:text-ink">
      <Icon icon={ArrowLeft01Icon} size={18} />
      {children}
    </Link>
  );
}
