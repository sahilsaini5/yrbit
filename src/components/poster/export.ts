/*
 * PNG export. The file is the on-screen canvas itself (1080 × 1350, drawn at 1:1, never
 * scaled by CSS), so the download matches the screen pixel for pixel.
 */

export const pngFilename = (login: string): string => `yearbit-${login}-2026.png`;

export type SaveOutcome = 'downloaded' | 'shared' | 'cancelled';

export function encodePng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The poster could not be encoded as PNG'))), 'image/png');
  });
}

/**
 * Phones get the share sheet ("Save Image", or straight into an app), because in-app browsers
 * (LinkedIn, Instagram) often ignore plain downloads. Desktops download the file directly.
 */
function prefersShareSheet(file: File): boolean {
  return matchMedia('(pointer: coarse)').matches && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
}

function download(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser time to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function savePoster(blob: Blob, login: string): Promise<SaveOutcome> {
  const filename = pngFilename(login);
  const file = new File([blob], filename, { type: 'image/png' });
  if (prefersShareSheet(file)) {
    try {
      await navigator.share({ files: [file], title: `@${login}'s 2026 on GitHub` });
      return 'shared';
    } catch (error: unknown) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      // Not allowed here (e.g. the tap's activation expired): fall back to a plain download.
    }
  }
  download(blob, filename);
  return 'downloaded';
}
