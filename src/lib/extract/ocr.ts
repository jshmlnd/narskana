import type { PDFPageProxy } from 'pdfjs-dist/types/src/display/api';

/** Lazily loads tesseract.js and OCRs a rendered PDF page. Runs fully on-device. */
export async function createTesseractOcr() {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  const ocr = async (page: PDFPageProxy) => {
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
    const { data } = await worker.recognize(canvas);
    return data.text;
  };
  return Object.assign(ocr, { done: () => worker.terminate().then(() => undefined) });
}
