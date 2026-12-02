import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { PDFPageProxy } from 'pdfjs-dist/types/src/display/api';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url';
import type { ExtractOptions, ExtractedDoc } from './index';

if (!import.meta.env.VITEST) pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export type OcrFn = (page: PDFPageProxy) => Promise<string>;

const MIN_TEXT = 20; // fewer chars than this = treat as scanned page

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
      if (text.trim().length >= MIN_TEXT) {
        opts.onProgress?.(n, doc.numPages, false);
        pages.push(text);
        continue;
      }
      opts.onProgress?.(n, doc.numPages, true);
      ocr ??= await defaultOcr();
      pages.push(await ocr(page));
      ocrPages.push(n);
    }
  } finally {
    if (!opts.ocr) await ocr?.done?.();
    await task.destroy();
  }
  return { pages, ocrPages };
}
