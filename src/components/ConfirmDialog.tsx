import { useEffect, useState, type ReactNode } from 'react';
import { Button } from './Button';

type Props = {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  /** Runs the action; the dialog shows a busy state and closes itself when it resolves. */
  onConfirm(): Promise<void> | void;
  onClose(): void;
};

/** In-app replacement for window.confirm, for destructive actions. Esc or the backdrop cancels. */
export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  async function confirm() {
    setBusy(true);
    try { await onConfirm(); } finally { setBusy(false); }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 sm:items-center"
      onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}
    >
      <div role="alertdialog" aria-modal aria-labelledby="confirm-title" className="toast-in w-full max-w-md rounded-t-sheet border-2 border-ink bg-surface p-5 shadow-sheet sm:rounded-sheet">
        <h2 id="confirm-title" className="text-lg font-bold">{title}</h2>
        <div className="mt-2 text-muted">{children}</div>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          {/* Focus starts on Cancel so a stray Enter never deletes anything. */}
          <Button autoFocus variant="ghost" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="danger" className="!bg-pen !text-surface hover:!bg-[#991b1b]" onClick={confirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</Button>
        </div>
      </div>
    </div>
  );
}
