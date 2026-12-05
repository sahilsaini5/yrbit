/*
 * The print reveal: a ragged band of green pixel squares sweeps down the poster, top to bottom.
 * Below the band is blank paper; each square flashes green, then shrinks away to uncover the
 * print beneath it. The real, sharp poster sits under the overlay from the first frame, so nothing
 * blurry or approximate is ever shown. Returns a function that stops the animation and shows the poster.
 */
import { ctx2d } from './dither';
import { ACCENT, H, PAPER, W } from './theme';

const BLOCK = 27; // divides 1080 × 1350 exactly: 40 × 50 squares
const COLS = W / BLOCK;
const ROWS = H / BLOCK;
const DEEP = '#1E7A42'; // a darker green, so the band reads as pixels rather than a flat bar

/* Timing, as shares of the whole animation (they add up to 1). */
const SWEEP = 0.72; // the band's journey from the top row to the bottom row
const RAGGED = 0.14; // how uneven its leading edge is
const GLOW = 0.14; // how long a square stays green before it has shrunk away

/** A stable pseudo-random number in [0, 1) per square, so the edge looks hand-inked, not striped. */
function noise(col: number, row: number): number {
  let h = Math.imul(col + 1, 374761393) ^ Math.imul(row + 1, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

interface Square {
  x: number;
  y: number;
  start: number;
  deep: boolean;
}

const SQUARES: Square[] = Array.from({ length: COLS * ROWS }, (_, i) => {
  const col = i % COLS;
  const row = Math.floor(i / COLS);
  return {
    x: col * BLOCK,
    y: row * BLOCK,
    start: (row / (ROWS - 1)) * SWEEP + noise(col, row) * RAGGED,
    deep: noise(row + 97, col + 31) > 0.72,
  };
});

function paint(x: CanvasRenderingContext2D, p: number): void {
  x.clearRect(0, 0, W, H);
  const paper = new Path2D();
  const bright = new Path2D();
  const deep = new Path2D();
  for (const s of SQUARES) {
    if (p < s.start) {
      paper.rect(s.x, s.y, BLOCK, BLOCK); // not printed yet
      continue;
    }
    const age = (p - s.start) / GLOW;
    if (age >= 1) continue; // printed: the poster shows through
    // A green square that shrinks to its centre as the print comes through around it.
    const size = (BLOCK - 3) * (1 - age * age);
    const inset = (BLOCK - size) / 2;
    (s.deep ? deep : bright).rect(s.x + inset, s.y + inset, size, size);
  }
  x.fillStyle = PAPER;
  x.fill(paper);
  x.fillStyle = ACCENT;
  x.fill(bright);
  x.fillStyle = DEEP;
  x.fill(deep);
}

export function revealPoster(src: HTMLCanvasElement, overlay: HTMLCanvasElement, durationMs = 1600): () => void {
  const show = () => {
    src.style.visibility = '';
    overlay.hidden = true;
  };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show();
    return show;
  }

  // Cover the poster with blank paper before it becomes visible, so it never flashes uncovered.
  const x = ctx2d(overlay);
  paint(x, 0);
  overlay.hidden = false;
  src.style.visibility = '';

  const t0 = performance.now();
  let raf = 0;
  let stopped = false;
  const frame = (now: number) => {
    if (stopped) return;
    const p = (now - t0) / durationMs;
    if (p >= 1) {
      show();
      return;
    }
    paint(x, p);
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);

  return () => {
    stopped = true;
    cancelAnimationFrame(raf);
    show();
  };
}
