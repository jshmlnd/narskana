import type { CardRow, DeckRow, SituationRow } from '../../data/types';
import { toRows } from './rows';

export type ExportFormat = 'docx' | 'pdf' | 'pptx';

export function safeFileName(title: string): string {
  return title.replace(/[\\/:*?"<>|]/g, '-').trim().slice(0, 80) || 'deck';
}

/** Builds the file in the browser (libraries load only when used) and downloads it. */
export async function exportDeck(format: ExportFormat, deck: DeckRow, cards: CardRow[], situations: Record<string, SituationRow>): Promise<void> {
  const rows = toRows(cards, situations);
  const blob =
    format === 'docx' ? await (await import('./docx')).toDocx(deck.title, rows)
    : format === 'pdf' ? (await import('./pdf')).toPdf(deck.title, rows)
    : await (await import('./pptx')).toPptx(deck.title, rows);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeFileName(deck.title)}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
