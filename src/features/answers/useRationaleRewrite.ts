import { useCallback, useEffect, useRef, useState } from 'react';
import { callFunction } from '../../data/api';

export type RewriteStatus = 'idle' | 'updating' | 'failed';

/**
 * Batches explanation rewrites: answer changes mark the deck dirty, and one call goes out
 * after an idle pause, when the page is hidden, or when the screen is left. Keeps taps instant.
 */
export function useRationaleRewrite(deckId: string, opts: { idleMs?: number; onDone?: () => void; hasStale?: boolean } = {}) {
  const idleMs = opts.idleMs ?? 20_000;
  const [status, setStatus] = useState<RewriteStatus>('idle');
  const dirty = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onDone = useRef(opts.onDone);
  onDone.current = opts.onDone;

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!dirty.current) return;
    dirty.current = false;
    setStatus('updating');
    try {
      await callFunction('rewrite-rationales', { deckId });
      setStatus('idle');
      onDone.current?.();
    } catch {
      dirty.current = true; // keep it pending so Retry or leaving the page tries again
      setStatus('failed');
    }
  }, [deckId]);

  const markDirty = useCallback(() => {
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, idleMs);
  }, [flush, idleMs]);

  // Explanations left stale by an earlier visit (e.g. closed before the rewrite ran) get retried.
  useEffect(() => {
    if (opts.hasStale && !dirty.current && status === 'idle') markDirty();
  }, [opts.hasStale]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      flush();
    };
  }, [flush]);

  return { status, flush, markDirty };
}
