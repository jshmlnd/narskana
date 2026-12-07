import { useState } from 'react';
import { ArrowDown01Icon, ArrowUp01Icon } from '@hugeicons/core-free-icons';
import { Icon } from './Icon';

export function SituationBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4 border-y border-dashed border-line">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-tap w-full items-center justify-between gap-3 text-left text-sm text-muted"
      >
        <span className="truncate font-mark">{open ? 'Situation' : text}</span>
        <Icon icon={open ? ArrowUp01Icon : ArrowDown01Icon} size={18} />
      </button>
      {open && <p className="pb-3 text-[15px] italic leading-relaxed text-ink/85">{text}</p>}
    </div>
  );
}
