import type { ReactNode } from 'react';

/** Login and sign-up: one handout sheet on the paper, the wordmark highlighted like a title she marked up. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <p className="font-mark text-[40px] font-bold leading-none tracking-tight">
            <span className="hl swipe-in">NarsKaNa</span>
          </p>
          <p className="mt-3 text-muted">Your reviewer, already marked up. For the PNLE.</p>
        </div>
        <div className="sheet p-6">
          <h1 className="mb-4 text-xl font-bold">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}

export const field = 'w-full min-h-tap rounded-sheet border border-ink/50 bg-surface px-3 placeholder:text-muted focus:border-ink focus:outline-none';
