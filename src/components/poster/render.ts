/*
 * The whole pipeline: fonts + ditherwave + avatar → three dither passes → one 2D canvas.
 * The page shows that same canvas and the PNG is exported from it, so they always match.
 */
import { ditherPass, type Engine, loadDitherwave } from './dither';
import { drawPoster } from './draw';
import type { PosterModel } from './model';
import { makeAvatarLayer, makeBgSource, makeGridSource, makeInkSource } from './sources';
import { ACCENT, H, PAPER, PAPER_HI, type PosterFonts, posterFonts, S, W } from './theme';

/**
 * document.fonts.ready only waits for fonts the page has already asked for, and the canvas
 * asks for none: load every face the poster draws with, explicitly, before drawing.
 */
async function fontsReady(f: PosterFonts): Promise<void> {
  const faces = [
    `700 100px ${f.serif}`,
    `600 40px ${f.serif}`,
    `500 40px ${f.serif}`,
    `400 40px ${f.serif}`,
    `400 12px ${f.mono}`,
    `500 12px ${f.mono}`,
    `600 12px ${f.mono}`,
  ];
  await Promise.all(faces.map((face) => document.fonts.load(face).catch(() => [])));
  await document.fonts.ready;
}

/** GitHub avatars send access-control-allow-origin: *, so the canvas stays exportable. */
function loadImage(src: string, timeoutMs = 4000): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;
    const end = (value: HTMLImageElement | null) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => end(img);
    img.onerror = () => end(null);
    setTimeout(() => end(null), timeoutMs);
    img.src = src;
  });
}

export interface RenderResult {
  engine: Engine;
}

/** Resolves to null, without touching the canvas, if the render was cancelled while loading. */
export async function renderPoster(canvas: HTMLCanvasElement, m: PosterModel, isCancelled: () => boolean = () => false): Promise<RenderResult | null> {
  const fonts = posterFonts();
  const [dw, avatarImg] = await Promise.all([loadDitherwave(), loadImage(m.avatarSrc), fontsReady(fonts)]);
  if (isCancelled()) return null;

  const seed = m.login.toLowerCase();
  const bg = ditherPass(dw, makeBgSource(seed), S, { mode: 'bayer', resolution: 450, palette: [PAPER, PAPER_HI], intensity: 1, matrixSize: 8 });
  const ink = ditherPass(dw, makeInkSource(m, fonts), S, { mode: 'bayer', resolution: 450, palette: [PAPER, ACCENT], intensity: 1, matrixSize: 8 });
  const grid = ditherPass(dw, makeGridSource(m), S, { mode: 'dots', resolution: 216, palette: [ACCENT, PAPER], intensity: 1 });
  const avatar = makeAvatarLayer(avatarImg, m.login, fonts);

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.clearRect(0, 0, W, H);
  drawPoster(ctx, m, { bg: bg.canvas, ink: ink.canvas, grid: grid.canvas, avatar }, fonts, new Date());

  const engine: Engine = [bg, ink, grid].every((p) => p.engine === 'webgl') ? 'webgl' : 'cpu';
  return { engine };
}
