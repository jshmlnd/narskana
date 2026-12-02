import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import type { ExportRow } from './rows';

export async function toDocx(title: string, rows: ExportRow[]): Promise<Blob> {
  const children: Paragraph[] = [new Paragraph({ text: title, heading: HeadingLevel.TITLE })];
  for (const r of rows) {
    if (r.situation) children.push(new Paragraph({ children: [new TextRun({ text: r.situation, italics: true })], spacing: { before: 240 } }));
    children.push(new Paragraph({ children: [new TextRun({ text: `${r.number}. ${r.question}`, bold: true })], spacing: { before: 200 } }));
    for (const ch of r.choices) children.push(new Paragraph({ text: ch, indent: { left: 360 } }));
    children.push(new Paragraph({ children: [new TextRun({ text: `Answer: ${r.answer}${r.unverified ? ' (Unverified)' : ''}`, bold: true })] }));
    if (r.explanation) children.push(new Paragraph({ text: `Explanation: ${r.explanation}` }));
  }
  return Packer.toBlob(new Document({ creator: 'NarsKaNa', title, sections: [{ children }] }));
}
