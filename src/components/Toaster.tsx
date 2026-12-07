import { useEffect, useState } from 'react';

type Kind = 'success' | 'error' | 'info';
type Toast = { id: number; message: string; kind: Kind };

// One shared queue; any screen can call toast() without a provider.
let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<(t: Toast[]) => void>();
const emit = () => listeners.forEach((l) => l(toasts));

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** Show a short message at the bottom of the screen. Errors stay longer. */
export function toast(message: string, kind: Kind = 'success') {
  const id = nextId++;
  toasts = [...toasts.slice(-2), { id, message, kind }]; // at most 3 on screen
  emit();
  setTimeout(() => dismissToast(id), kind === 'error' ? 6000 : 3000);
}

const LABEL: Record<Kind, { text: string; cls: string }> = {
  success: { text: 'Done', cls: 'hl text-ink' },
  error: { text: 'Oops', cls: 'bg-pen px-1 text-surface' },
  info: { text: 'Note', cls: 'hl-yellow text-ink' },
};

export function Toaster() {
  const [list, setList] = useState(toasts);
  useEffect(() => {
    listeners.add(setList);
    return () => { listeners.delete(setList); };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div
          key={t.id}
          role={t.kind === 'error' ? 'alert' : 'status'}
          className={`toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-sheet border-2 bg-surface px-4 py-3 shadow-sheet ${t.kind === 'error' ? 'border-pen' : 'border-ink'}`}
        >
          <span className={`shrink-0 font-mark text-xs font-bold uppercase leading-6 ${LABEL[t.kind].cls}`}>{LABEL[t.kind].text}</span>
          <p className="min-w-0 flex-1 text-sm leading-6 text-ink">{t.message}</p>
          <button type="button" aria-label="Dismiss" onClick={() => dismissToast(t.id)} className="-my-2 -mr-2 min-h-tap min-w-tap shrink-0 font-mark text-muted hover:text-ink">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
