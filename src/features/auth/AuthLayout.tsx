import type { ReactNode } from 'react';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <p className="text-4xl font-extrabold tracking-tight">
            Nars<span className="text-accent">KaNa</span>
          </p>
          <p className="mt-2 text-muted">Review smarter for the PNLE.</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6">
          <h1 className="mb-4 text-xl font-semibold">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}

export const field = 'w-full min-h-tap rounded-xl border border-line bg-bg px-3 focus:border-accent focus:outline-none';
