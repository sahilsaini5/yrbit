/*
 * Greyscale sources for the dither passes, plus the avatar. Ported from the preview.
 * ditherwave's bayer threshold is centred (−0.5…+0.5), so with intensity 1 a source
 * grey of p prints with ink coverage ≈ p on a two-colour palette.
 */
import { cellPos, GRID } from './calendar';
import { ctx2d, makeCanvas } from './dither';
import type { PosterModel } from './model';
import { AV, BONE, CW, DENS, H, LV, M, type PosterFonts, S, W, YEAR_BASE, YEAR_SIZE, YEAR_X } from './theme';

const grey = (p: number): string => {
  const v = Math.round(255 * p);
  return `rgb(${v},${v},${v})`;
};

/* Seeded randomness, so a user's paper grain is the same on every render. */
function seedOf(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(str: string): () => number {
  let a = seedOf(str);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The breakdown bar's segments: commits, PRs, issues, reviews, with 4 px gaps. */
export function barSegments(b: PosterModel['breakdown']): { k: number; x: number; w: number }[] {
  const values = [b.commits, b.prs, b.issues, b.reviews];
  const sum = values.reduce((a, v) => a + v, 0);
  if (!sum) return [];
  const gap = 4;
  const nonZero = values.filter((v) => v > 0).length;
  const avail = CW - gap * (nonZero - 1);
  let x = M;
  const out: { k: number; x: number; w: number }[] = [];
  values.forEach((v, k) => {
    if (!v) return;
    const w = Math.max(3, Math.round((avail * v) / sum));
    out.push({ k, x, w });
    x += w + gap;
  });
  const last = out[out.length - 1];
  last.w = M + CW - last.x;
  return out;
}

/** Paper: soft noise plus a glow from the top centre, dithered into two greens. */
export function makeBgSource(seed: string): HTMLCanvasElement {
  const c = makeCanvas(S);
  const x = ctx2d(c);
  const r = rng(`${seed}|bg`);
  x.fillStyle = '#000';
  x.fillRect(0, 0, S, S);
  const n = makeCanvas(14, 18);
  const nx = ctx2d(n);
  const id = nx.createImageData(14, 18);
  for (let i = 0; i < id.data.length; i += 4) {
    const v = r() * 26;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
    id.data[i + 3] = 255;
  }
  nx.putImageData(id, 0, 0);
  x.imageSmoothingQuality = 'high';
  x.drawImage(n, -40, -40, W + 80, H + 80);
  x.globalCompositeOperation = 'lighter';
  const g = x.createRadialGradient(540, -60, 0, 540, -60, 1050);
  g.addColorStop(0, 'rgb(92,92,92)');
  g.addColorStop(1, 'rgb(0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, S, S);
  return c;
}

/** Inked shapes: the big "2026", the breakdown bar, its swatches and the footer strip. */
export function makeInkSource(m: PosterModel, fonts: PosterFonts): HTMLCanvasElement {
  const c = makeCanvas(S);
  const x = ctx2d(c);
  x.fillStyle = '#000';
  x.fillRect(0, 0, S, S);
  x.font = `700 ${YEAR_SIZE}px ${fonts.serif}`;
  const g = x.createLinearGradient(0, YEAR_BASE - YEAR_SIZE * 0.72, 0, YEAR_BASE);
  g.addColorStop(0, grey(1));
  g.addColorStop(0.4, grey(1));
  g.addColorStop(1, grey(0.28));
  x.fillStyle = g;
  x.fillText('2026', YEAR_X, YEAR_BASE);
  for (const s of barSegments(m.breakdown)) {
    x.fillStyle = grey(DENS[s.k]);
    x.fillRect(s.x, 498, s.w, 12);
  }
  if (m.total) {
    DENS.forEach((p, k) => {
      x.fillStyle = grey(p);
      x.fillRect(M + k * 234, 526, 9, 9);
    });
  }
  [1, 0.7, 0.4, 0.15].forEach((p, j) => {
    x.fillStyle = grey(p);
    x.fillRect(1008 - 68 + j * 18, 1290, 14, 10);
  });
  return c;
}

/** The contribution grid as greys: darker = busier = bigger halftone dot. */
export function makeGridSource(m: PosterModel): HTMLCanvasElement {
  const c = makeCanvas(S);
  const x = ctx2d(c);
  x.fillStyle = '#fff';
  x.fillRect(0, 0, S, S);
  for (let i = 0; i <= m.tIdx; i++) {
    const level = m.levels[i];
    if (!level) continue;
    const p = cellPos(i);
    x.fillStyle = grey(LV[level]);
    x.fillRect(p.x, p.y, GRID.cell, GRID.cell);
  }
  return c;
}

/**
 * Avatar: a clean, sharp photo (not dithered) so the face stays recognisable.
 * Drawn at 2× for crispness and toned from paper to bone to sit in the one-ink palette.
 * Falls back to a monogram if the photo can't load or can't be read.
 */
export function makeAvatarLayer(img: HTMLImageElement | null, login: string, fonts: PosterFonts): HTMLCanvasElement {
  const A = AV * 2;
  const c = makeCanvas(A);
  const x = ctx2d(c);
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  if (img) {
    try {
      const sw = img.naturalWidth || img.width;
      const sh = img.naturalHeight || img.height;
      const side = Math.min(sw, sh);
      x.drawImage(img, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, A, A);
      const id = x.getImageData(0, 0, A, A);
      const d = id.data;
      for (let k = 0; k < d.length; k += 4) {
        let l = (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
        l = Math.min(1, Math.max(0, (l - 0.5) * 1.12 + 0.5));
        d[k] = 15 + (234 - 15) * l;
        d[k + 1] = 19 + (227 - 19) * l;
        d[k + 2] = 16 + (210 - 16) * l;
      }
      x.putImageData(id, 0, 0);
      return c;
    } catch {
      // A tainted or broken image: fall through to the monogram.
    }
  }
  x.fillStyle = '#1C231D';
  x.fillRect(0, 0, A, A);
  x.fillStyle = BONE;
  x.font = `700 120px ${fonts.serif}`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText((login[0] ?? '?').toUpperCase(), A / 2, A / 2 + 6);
  return c;
}
