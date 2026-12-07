import type { PDFPageProxy } from 'pdfjs-dist/types/src/display/api';

/** Coloured and pale handwriting reads far better as solid black. Blue is ignored so yellow highlighter turns white. */
function darkenInk(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = Math.min(d[i], d[i + 1]) < 190 ? 0 : 255;
  ctx.putImageData(image, 0, 0);
}

/** Lazily loads tesseract.js and OCRs a rendered PDF page. Runs fully on-device. */
export async function createTesseractOcr() {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng');
  const ocr = async (page: PDFPageProxy, ink = false) => {
    const viewport = page.getViewport({ scale: 2 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise;
    if (ink) darkenInk(canvas);
    const { data } = await worker.recognize(canvas);
    return data.text;
  };
  return Object.assign(ocr, { done: () => worker.terminate().then(() => undefined) });
}
