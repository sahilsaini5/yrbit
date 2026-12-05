/*
 * Dither materialise: pixel blocks appear in Bayer order while the mosaic sharpens
 * 36 → 18 → 9 → 4.5 → 2 px, then the real canvas snaps in. Ported from the preview.
 * Returns a function that stops the animation and shows the poster.
 */
import { B8, ctx2d, makeCanvas } from './dither';
import { H, W } from './theme';

const BLOCK = 18;

export function revealPoster(src: HTMLCanvasElement, overlay: HTMLCanvasElement, durationMs = 1500): () => void {
  const show = () => {
    src.style.visibility = '';
    overlay.hidden = true;
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show();
    return show;
  }

  src.style.visibility = 'hidden';
  overlay.hidden = false;
  const x = ctx2d(overlay);
  x.clearRect(0, 0, W, H);
  const tmp = makeCanvas(1);
  const cols = Math.ceil(W / BLOCK);
  const rows = Math.ceil(H / BLOCK);
  const t0 = performance.now();
  let raf = 0;
  let stopped = false;

  const frame = (now: number) => {
    if (stopped) return;
    const p = Math.min(1, (now - t0) / durationMs);
    const cs = p < 0.24 ? 36 : p < 0.42 ? 18 : p < 0.6 ? 9 : p < 0.76 ? 4.5 : p < 0.9 ? 2 : 0;
    if (!cs) {
      show();
      return;
    }
    const mw = Math.max(1, Math.round(W / cs));
    const mh = Math.max(1, Math.round(H / cs));
    tmp.width = mw;
    tmp.height = mh;
    const tx = ctx2d(tmp);
    tx.imageSmoothingEnabled = true;
    tx.imageSmoothingQuality = 'medium';
    tx.drawImage(src, 0, 0, mw, mh);
    x.clearRect(0, 0, W, H);
    x.imageSmoothingEnabled = false;
    x.drawImage(tmp, 0, 0, W, H);
    const t = Math.min(1, p / 0.58); // the dissolve finishes a little past halfway
    if (t < 1) {
      for (let cy = 0; cy < rows; cy++) {
        for (let cx = 0; cx < cols; cx++) {
          if ((B8[(cy % 8) * 8 + (cx % 8)] + 0.5) / 64 >= t) x.clearRect(cx * BLOCK, cy * BLOCK, BLOCK, BLOCK);
        }
      }
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    show();
  };
}
