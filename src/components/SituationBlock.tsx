import { useState } from 'react';

export function SituationBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-3 rounded-xl border border-line bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-tap w-full items-center justify-between px-3 text-left text-sm text-muted"
      >
        <span className="truncate">{open ? 'Situation' : text}</span>
        <span aria-hidden>{open ? '▴' : '▾'}</span>
      </button>
      {open && <p className="px-3 pb-3 text-sm italic text-zinc-300">{text}</p>}
    </div>
  );
}
