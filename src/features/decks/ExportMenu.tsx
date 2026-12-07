import { useState } from 'react';
import type { CardRow, DeckRow, SituationRow } from '../../data/types';
import { exportDeck, type ExportFormat } from '../../lib/export';
import { Button } from '../../components/Button';

const FORMATS: { format: ExportFormat; label: string }[] = [
  { format: 'docx', label: 'Word (.docx)' },
  { format: 'pdf', label: 'PDF' },
  { format: 'pptx', label: 'PowerPoint (.pptx)' },
];

export function ExportMenu({ deck, cards, situations }: { deck: DeckRow; cards: CardRow[]; situations: Record<string, SituationRow> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(format: ExportFormat) {
    setBusy(true);
    setError(null);
    try {
      await exportDeck(format, deck, cards, situations);
      setOpen(false);
    } catch {
      setError("Couldn't create the file.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <Button variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)} disabled={!cards.length}>
        {busy ? 'Preparing…' : 'Export'}
      </Button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-56 rounded-sheet border border-line bg-surface p-1 shadow-lg" role="menu">
          {FORMATS.map((f) => (
            <button key={f.format} role="menuitem" disabled={busy} onClick={() => run(f.format)} className="flex min-h-tap w-full items-center rounded-sheet px-3 text-left text-sm hover:bg-raised disabled:opacity-50">
              {f.label}
            </button>
          ))}
          {error && <p className="px-3 py-2 text-xs text-pen" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
