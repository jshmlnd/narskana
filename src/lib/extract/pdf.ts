import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFPageProxy } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url';
import type { ExtractOptions, ExtractedDoc } from './index';

if (!import.meta.env.VITEST) pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type OcrFn = (page: PDFPageProxy, ink?: boolean) => Promise<string>;

const MIN_TEXT = 20; // fewer chars than this = treat as scanned page
// shortcut: pages with more text than this are never checked for handwriting, raise it if annotated handouts come through.
const SPARSE_TEXT = 1000;

const words = (s: string): string[] => s.toLowerCase().match(/[a-z]{3,}/g) ?? [];

/** Words in the page image that the text layer doesn't account for (a repeated word counts each extra time). */
function extraWords(seen: string, text: string): number {
  const left = words(text);
  return words(seen).filter((w) => {
    const i = left.indexOf(w);
    if (i >= 0) left.splice(i, 1);
    return i < 0;
  }).length;
}

async function pageText(page: PDFPageProxy): Promise<string> {
  const content = await page.getTextContent();
  let out = '';
  for (const item of content.items) {
    if (!('str' in item)) continue;
    out += item.str + (item.hasEOL ? '\n' : '');
  }
  return out;
}

export async function extractPdf(data: ArrayBuffer, opts: ExtractOptions, defaultOcr: () => Promise<OcrFn & { done?: () => Promise<void> }>): Promise<ExtractedDoc> {
  const task = pdfjs.getDocument({ data: new Uint8Array(data), verbosity: pdfjs.VerbosityLevel.ERRORS });
  const doc = await task.promise;
  const pages: string[] = [];
  const ocrPages: number[] = [];
  let ocr: (OcrFn & { done?: () => Promise<void> }) | null = opts.ocr ?? null;
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const text = await pageText(page);
      const length = text.trim().length;
      if (length >= SPARSE_TEXT) {
        opts.onProgress?.(n, doc.numPages, false);
        pages.push(text);
        continue;
      }
      opts.onProgress?.(n, doc.numPages, true);
      if (length < MIN_TEXT) {
        ocr ??= await defaultOcr();
        pages.push(await ocr(page));
        ocrPages.push(n);
        continue;
      }
      // Lecture slides often hold the answers as handwriting drawn over the page, which the text layer misses.
      let seen = '';
      try {
        ocr ??= await defaultOcr();
        seen = await ocr(page, true);
      } catch {
        // The text layer still works without the picture.
      }
      if (extraWords(seen, text) >= 3) {
        pages.push(`${text}
${seen}`);
        ocrPages.push(n);
      } else {
        pages.push(text);
      }
    }
  } finally {
    if (!opts.ocr) await ocr?.done?.();
    await task.destroy();
  }
  return { pages, ocrPages };
}
