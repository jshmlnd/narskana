import PptxGenJS from 'pptxgenjs';
import type { ExportRow } from './rows';

const BG = '120f17';
const ACCENT = 'ec4899';
const TEXT = 'e4e4e7';
const MUTED = 'a89eb3';

/** A title slide, then a question slide and an answer slide per card, for self-quizzing. */
export async function toPptx(title: string, rows: ExportRow[]): Promise<Blob> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.title = title;

  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: BG };
  titleSlide.addText(title, { x: 0.6, y: 2.6, w: 12, h: 1.2, fontSize: 40, bold: true, color: TEXT });
  titleSlide.addText('NarsKaNa', { x: 0.6, y: 3.8, w: 12, h: 0.6, fontSize: 20, color: ACCENT });

  for (const r of rows) {
    const q = pptx.addSlide();
    q.background = { color: BG };
    let y = 0.5;
    if (r.situation) {
      q.addText(r.situation, { x: 0.6, y, w: 12, h: 1.1, fontSize: 14, italic: true, color: MUTED, valign: 'top' });
      y += 1.2;
    }
    q.addText(`${r.number}. ${r.question}`, { x: 0.6, y, w: 12, h: 1.4, fontSize: 24, bold: true, color: TEXT, valign: 'top' });
    if (r.choices.length) q.addText(r.choices.join('\n'), { x: 0.9, y: y + 1.5, w: 11.6, h: 3.5, fontSize: 18, color: TEXT, valign: 'top' });

    const a = pptx.addSlide();
    a.background = { color: BG };
    a.addText(`${r.number}. Answer`, { x: 0.6, y: 0.5, w: 12, h: 0.7, fontSize: 18, color: MUTED });
    a.addText(r.answer, { x: 0.6, y: 1.3, w: 12, h: 1.4, fontSize: 30, bold: true, color: ACCENT, valign: 'top' });
    if (r.unverified) a.addText('(Unverified) — the AI picked this answer; it has not been checked yet.', { x: 0.6, y: 2.8, w: 12, h: 0.6, fontSize: 14, color: 'fcd34d' });
    if (r.explanation) a.addText(r.explanation, { x: 0.6, y: 3.6, w: 12, h: 2.5, fontSize: 18, color: TEXT, valign: 'top' });
  }
  return (await pptx.write({ outputType: 'blob' })) as Blob;
}
