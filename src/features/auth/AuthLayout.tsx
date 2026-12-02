import Aurora from '../../components/reactbits/Aurora';
import type { ReactNode } from 'react';
import ShinyText from '../../components/reactbits/ShinyText';
import { useReducedMotion } from '../../app/useReducedMotion';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  const still = useReducedMotion();
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      {/* React Bits Aurora behind the login and sign-up forms; frozen for "reduce motion". */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[60vh] opacity-70" aria-hidden>
        <Aurora colorStops={['#ec4899', '#7c3aed', '#ec4899']} amplitude={1.1} blend={0.6} paused={still} />
      </div>
      <div className="relative z-10 w-full max-w-sm space-y-6">
        <div className="text-center">
          <p className="text-4xl font-extrabold tracking-tight">
            Nars<ShinyText text="KaNa" color="#ec4899" shineColor="#fbcfe8" speed={3} disabled={still} />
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
