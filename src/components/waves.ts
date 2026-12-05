/*
 * Live ditherwave waves on a canvas made for one mount only. On cleanup the waves stop, the WebGL
 * context is released and the canvas removed. Browsers cap live WebGL contexts (about 16), so they
 * must never pile up, and a remount (including Next keeping a page alive across back/forward)
 * always gets a fresh context instead of a lost one.
 */
import type { DitheredWavesOptions } from 'ditherwave/vanilla';
import { loadDitherwave } from './poster/dither';

interface MountOptions {
  /** Keep only the first frames on screen, then stop the shader (for reduced motion). */
  still?: boolean;
  onFail?: () => void;
}

export function mountWaves(container: HTMLElement, options: DitheredWavesOptions, { still = false, onFail }: MountOptions = {}): () => void {
  let alive = true;
  let handle: { destroy: () => void } | null = null;
  let raf = 0;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  void loadDitherwave().then((dw) => {
    if (!alive) return;
    if (!dw) {
      onFail?.();
      return;
    }
    try {
      handle = dw.createDitheredWaves(canvas, options);
      // ditherwave keeps redrawing even with animation disabled: let two frames land, then stop it.
      if (still) raf = requestAnimationFrame(() => (raf = requestAnimationFrame(() => handle?.destroy())));
    } catch {
      handle = null;
      onFail?.();
    }
  });

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    if (handle) {
      handle.destroy();
      canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    }
    canvas.remove();
  };
}
