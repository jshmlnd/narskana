import { FileTooLargeError, UnsupportedFileError } from './errors';
import type { OcrFn } from './pdf';

export { FileTooLargeError, UnsupportedFileError };
export type ExtractedDoc = { pages: string[]; ocrPages: number[] };
export type ExtractOptions = {
  onProgress?: (page: number, total: number, ocr: boolean) => void;
  ocr?: OcrFn;
};

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export async function extractDocument(file: File, opts: ExtractOptions = {}): Promise<ExtractedDoc> {
  const ext = file.name.toLowerCase().split('.').pop();
  if (ext !== 'pdf' && ext !== 'docx' && ext !== 'pptx') throw new UnsupportedFileError(file.name);
  if (file.size > MAX_FILE_BYTES) throw new FileTooLargeError();
  const data = await file.arrayBuffer();
  if (ext === 'pdf') {
    const { extractPdf } = await import('./pdf');
    const { createTesseractOcr } = await import('./ocr');
    return extractPdf(data, opts, createTesseractOcr);
  }
  const office = await import('./office');
  return { pages: await (ext === 'docx' ? office.extractDocx(data) : office.extractPptx(data)), ocrPages: [] };
}
