type Candidate = { kind: string; canDownload: boolean; name: string; size: number | null };

// Only a presentation filter. The server still checks version, permission and image magic.
export function imageCandidate(item: Candidate) {
  return item.kind === 'file' && item.canDownload && item.size !== null && item.size <= 16 * 1024 * 1024
    && /.+\.(?:png|jpe?g|webp)$/i.test(item.name);
}

export function galleryImages<T extends Candidate>(items: readonly T[]) {
  return items.filter(imageCandidate);
}

export function pdfPageCount(total: number) {
  if (!Number.isSafeInteger(total) || total < 1) throw new Error();
  return Math.min(total, 100);
}

export function pdfScale(width: number, height: number) {
  if (!Number.isFinite(width * height) || width <= 0 || height <= 0) throw new Error();
  return Math.min(1.5, Math.sqrt(4000000 / (width * height)), 1600 / Math.max(width, height));
}
