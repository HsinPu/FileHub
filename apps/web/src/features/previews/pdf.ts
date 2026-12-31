import { pdfPageCount, pdfScale } from './gallery.js';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

export async function drawPdf(bytes: Uint8Array<ArrayBuffer>, canvas: HTMLCanvasElement, signal: AbortSignal, number: number): Promise<number> {
  const pdf = await import('pdfjs-dist');
  signal.throwIfAborted();
  pdf.GlobalWorkerOptions.workerSrc = workerUrl;
  const worker = new pdf.PDFWorker();
  const task = pdf.getDocument({ data: bytes.slice(), worker, enableXfa: false, disableFontFace: true, useSystemFonts: false, useWasm: false, useWorkerFetch: false, stopAtErrors: true, maxImageSize: 4000000, canvasMaxAreaInBytes: 16000000, isOffscreenCanvasSupported: false, isImageDecoderSupported: false, verbosity: 0 });
  let render: ReturnType<Awaited<ReturnType<Awaited<typeof task.promise>['getPage']>>['render']> | undefined;
  // A terminated worker may leave a pending promise. Reject the whole job on timeout/abort.
  const deadline = AbortSignal.timeout(5000);
  const combined = AbortSignal.any([signal, deadline]);
  let rejectJob: (reason: unknown) => void;
  const interrupted = new Promise<never>((_, reject) => { rejectJob = reject; });
  const cancel = () => rejectJob(combined.reason);
  combined.addEventListener('abort', cancel, { once: true });
  try {
    const document = await Promise.race([task.promise, interrupted]);
    if (!Number.isInteger(number) || number < 1 || number > pdfPageCount(document.numPages)) throw new Error();
    const page = await Promise.race([document.getPage(number), interrupted]);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: pdfScale(base.width, base.height) });
    canvas.width = Math.max(1, Math.floor(viewport.width)); canvas.height = Math.max(1, Math.floor(viewport.height));
    render = page.render({ canvas, viewport, annotationMode: pdf.AnnotationMode.DISABLE });
    await Promise.race([render.promise, interrupted]);
    combined.throwIfAborted();
    return document.numPages;
  } finally {
    combined.removeEventListener('abort', cancel);
    render?.cancel(); worker.destroy(); void task.destroy().catch(() => undefined);
  }
}
