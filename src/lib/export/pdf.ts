import { jsPDF } from 'jspdf';
import type { ExportRow } from './rows';

const MARGIN = 48;
const LINE = 15;

export function toPdf(title: string, rows: ExportRow[]): Blob {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: false });
  const width = doc.internal.pageSize.getWidth() - MARGIN * 2;
  const bottom = doc.internal.pageSize.getHeight() - MARGIN;
  let y = MARGIN;

  const write = (text: string, style: 'normal' | 'bold' | 'italic' = 'normal', size = 11, indent = 0) => {
    doc.setFont('helvetica', style).setFontSize(size);
    for (const line of doc.splitTextToSize(text, width - indent) as string[]) {
      if (y > bottom) { doc.addPage(); y = MARGIN; }
      doc.text(line, MARGIN + indent, y);
      y += size + 4;
    }
  };

  write(title, 'bold', 18);
  y += LINE;
  for (const r of rows) {
    if (r.situation) write(r.situation, 'italic');
    write(`${r.number}. ${r.question}`, 'bold');
    for (const ch of r.choices) write(ch, 'normal', 11, 16);
    write(`Answer: ${r.answer}${r.unverified ? ' (Unverified)' : ''}`, 'bold');
    if (r.explanation) write(`Explanation: ${r.explanation}`);
    y += LINE;
  }
  return doc.output('blob');
}
