import { PDFDocument, StandardFonts } from 'pdf-lib';
import JSZip from 'jszip';
import { extractDocument, FileTooLargeError, UnsupportedFileError } from './index';

async function makePdf() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.addPage().drawText('1. What is Community Health Nursing?', { x: 50, y: 700, font, size: 12 });
  doc.addPage(); // blank page -> OCR
  return new File([(await doc.save()) as Uint8Array<ArrayBuffer>], 'Recall.PDF', { type: 'application/pdf' });
}

it('reads PDF text and OCRs pages without a text layer', async () => {
  const ocr = vi.fn().mockResolvedValue('2. OCR question');
  const progress: [number, number, boolean][] = [];
  const out = await extractDocument(await makePdf(), { ocr, onProgress: (p, t, o) => progress.push([p, t, o]) });
  expect(out.pages[0]).toContain('Community Health Nursing');
  expect(out.pages[1]).toBe('2. OCR question');
  expect(out.ocrPages).toEqual([2]);
  expect(ocr).toHaveBeenCalledTimes(2); // page 1 is sparse, so it is also checked for writing the text layer misses
  expect(progress).toContainEqual([2, 2, true]);
});

it('adds what the page image says when a slide holds more than its text layer', async () => {
  const ocr = vi.fn().mockResolvedValueOnce('Causes: weak lower esophageal sphincter, slow gastric motility, pyloric stenosis').mockResolvedValueOnce('');
  const out = await extractDocument(await makePdf(), { ocr });
  expect(out.pages[0]).toContain('Community Health Nursing');
  expect(out.pages[0]).toContain('pyloric stenosis');
  expect(out.ocrPages).toEqual([1, 2]);
  expect(ocr.mock.calls[0][1]).toBe(true); // handwriting pass boosts coloured ink
});

it('keeps the text layer if the page image cannot be read', async () => {
  const ocr = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('');
  const out = await extractDocument(await makePdf(), { ocr });
  expect(out.pages[0]).toContain('Community Health Nursing');
});

it('orders PowerPoint slides numerically', async () => {
  const zip = new JSZip();
  zip.file('ppt/slides/slide10.xml', '<p:sld><a:t>Tenth</a:t></p:sld>');
  zip.file('ppt/slides/slide2.xml', '<p:sld><a:t>Second</a:t><a:t>line &amp; more</a:t></p:sld>');
  const file = new File([(await zip.generateAsync({ type: 'uint8array' })) as Uint8Array<ArrayBuffer>], 'deck.pptx');
  const out = await extractDocument(file);
  expect(out.pages).toEqual(['Second\nline & more', 'Tenth']);
});

it('rejects unsupported file types', async () => {
  await expect(extractDocument(new File(['hi'], 'notes.txt'))).rejects.toBeInstanceOf(UnsupportedFileError);
});

it('rejects files over 25 MB', async () => {
  const big = new File([new Uint8Array(26 * 1024 * 1024)], 'big.pdf');
  await expect(extractDocument(big)).rejects.toBeInstanceOf(FileTooLargeError);
});
