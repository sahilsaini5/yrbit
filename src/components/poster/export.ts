/*
 * PNG export. The file is the on-screen canvas itself (1080 × 1350, drawn at 1:1, never
 * scaled by CSS), so the download matches the screen pixel for pixel.
 */

export const pngFilename = (login: string): string => `yearbit-${login}-2026.png`;

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The poster could not be encoded as PNG'))), 'image/png');
  });
}

export async function downloadPoster(canvas: HTMLCanvasElement, login: string): Promise<void> {
  const blob = await toBlob(canvas);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = pngFilename(login);
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Give the browser time to start the download before the URL goes away.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
