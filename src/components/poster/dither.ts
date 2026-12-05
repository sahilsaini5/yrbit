/*
 * The dither engine. A square 2D source → ditherwave's createDither (WebGL2) → render()
 * → synchronous drawImage into a plain canvas. ditherwave doesn't keep its drawing buffer,
 * so the read-back must happen in the same task as render(). Without WebGL2, a CPU mirror
 * of the same shaders runs instead, so the poster always looks dithered.
 */
import type * as Ditherwave from 'ditherwave/vanilla';

type DitherwaveModule = typeof Ditherwave;

/** 8×8 Bayer matrix, as in ditherwave's shader. */
export const B8 = [
  0, 48, 12, 60, 3, 51, 15, 63, 32, 16, 44, 28, 35, 19, 47, 31, 8, 56, 4, 52, 11, 59, 7, 55, 40, 24, 36, 20, 43, 27, 39, 23,
  2, 50, 14, 62, 1, 49, 13, 61, 34, 18, 46, 30, 33, 17, 45, 29, 10, 58, 6, 54, 9, 57, 5, 53, 42, 26, 38, 22, 41, 25, 37, 21,
];

export type Engine = 'webgl' | 'cpu';

export interface PassOptions {
  mode: 'bayer' | 'dots';
  resolution: number;
  palette: string[];
  intensity?: number;
  matrixSize?: 2 | 4 | 8;
}

export function makeCanvas(w: number, h: number = w): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const x = c.getContext('2d', { willReadFrequently: false });
  if (!x) throw new Error('2D canvas is not available');
  return x;
}

export const hexRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

let ditherwave: Promise<DitherwaveModule | null> | null = null;
let webglOk = true;

/** Loaded on demand: it touches the DOM, so it never runs on the server. */
export function loadDitherwave(): Promise<DitherwaveModule | null> {
  ditherwave ??= import('ditherwave/vanilla').catch(() => {
    ditherwave = null; // e.g. a deploy swapped the chunk: try again next time
    return null;
  });
  return ditherwave;
}

/**
 * One pass: square source → square dithered canvas. Square because ditherwave's u_res
 * is (resolution, resolution): cells are only square on a square target.
 */
export function ditherPass(
  dw: DitherwaveModule | null,
  source: HTMLCanvasElement,
  size: number,
  opts: PassOptions,
): { canvas: HTMLCanvasElement; engine: Engine } {
  if (dw && webglOk) {
    // Laid out offscreen, not display:none, so ditherwave can read clientWidth.
    const wrap = document.createElement('div');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText = `position:fixed;left:-20000px;top:0;width:${size}px;height:${size}px;pointer-events:none`;
    const target = document.createElement('canvas');
    target.style.cssText = 'width:100%;height:100%;display:block';
    wrap.appendChild(target);
    document.body.appendChild(wrap);
    try {
      const handle = dw.createDither(target, source, { ...opts, pixelRatio: 1, animate: false });
      handle.render();
      const out = makeCanvas(size);
      ctx2d(out).drawImage(target, 0, 0, size, size); // same task as render()
      handle.destroy();
      target.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
      return { canvas: out, engine: 'webgl' };
    } catch (error: unknown) {
      console.warn('[yearbit] WebGL dither failed; using the CPU fallback.', error);
      webglOk = false;
    } finally {
      wrap.remove();
    }
  }
  return { canvas: cpuDither(source, size, opts), engine: 'cpu' };
}

/** CPU mirror of ditherwave's bayer and dots shaders. */
function cpuDither(src: HTMLCanvasElement, size: number, o: PassOptions): HTMLCanvasElement {
  const sd = ctx2d(src).getImageData(0, 0, size, size).data;
  const pal = o.palette.map(hexRgb);
  const n = pal.length;
  const R = o.resolution;
  const cell = size / R;
  const lum = (x: number, y: number) => {
    const k = (Math.min(size - 1, y) * size + Math.min(size - 1, x)) * 4;
    return (0.2126 * sd[k] + 0.7152 * sd[k + 1] + 0.0722 * sd[k + 2]) / 255;
  };
  const out = makeCanvas(size);
  const ox = ctx2d(out);

  if (o.mode === 'dots') {
    const id = ox.createImageData(size, size);
    const d = id.data;
    const a = (15 * Math.PI) / 180;
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    const ink = pal[0];
    const paper = pal[n - 1];
    const gain = 0.58 * (0.6 + 0.4 * (o.intensity ?? 1));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const ux = (x + 0.5) / size - 0.5;
        const uy = (y + 0.5) / size - 0.5;
        const px = (cs * ux + sn * uy) * R;
        const py = (-sn * ux + cs * uy) * R;
        const fx = px - Math.floor(px) - 0.5;
        const fy = py - Math.floor(py) - 0.5;
        const l = lum(Math.floor((Math.floor(x / cell) + 0.5) * cell), Math.floor((Math.floor(y / cell) + 0.5) * cell));
        const rr = Math.sqrt(1 - l) * gain;
        const m = Math.max(0, Math.min(1, (rr - Math.hypot(fx, fy)) / 0.08 + 0.5));
        const k = (y * size + x) * 4;
        d[k] = paper[0] + (ink[0] - paper[0]) * m;
        d[k + 1] = paper[1] + (ink[1] - paper[1]) * m;
        d[k + 2] = paper[2] + (ink[2] - paper[2]) * m;
        d[k + 3] = 255;
      }
    }
    ox.putImageData(id, 0, 0);
    return out;
  }

  const small = makeCanvas(R);
  const sx = ctx2d(small);
  const id = sx.createImageData(R, R);
  const d = id.data;
  for (let cy = 0; cy < R; cy++) {
    for (let cx = 0; cx < R; cx++) {
      const l = lum(Math.floor((cx + 0.5) * cell), Math.floor((cy + 0.5) * cell));
      const th = B8[(cy % 8) * 8 + (cx % 8)] / 64 - 0.5;
      const q = Math.floor(Math.min(1, l + th * (o.intensity ?? 1)) * (n - 1) + 0.5);
      const c = pal[Math.max(0, Math.min(n - 1, q))];
      const k = (cy * R + cx) * 4;
      d[k] = c[0];
      d[k + 1] = c[1];
      d[k + 2] = c[2];
      d[k + 3] = 255;
    }
  }
  sx.putImageData(id, 0, 0);
  ox.imageSmoothingEnabled = false;
  ox.drawImage(small, 0, 0, size, size);
  return out;
}
