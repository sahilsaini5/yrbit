'use client';

import { useEffect } from 'react';
import { B8, hexRgb } from '@/components/poster/dither';
import { ACCENT, BONE } from '@/components/poster/theme';

/**
 * Bayer-dithered gradient strips used as text fills (the wordmark, step numbers, error codes).
 * A tiny 8-px-wide image, solid at the top and dissolving downwards, tiled with background-clip: text.
 */
function ditherFill(hex: string, rows: number, solid: number, end: number): string {
  const c = document.createElement('canvas');
  c.width = 8;
  c.height = rows;
  const x = c.getContext('2d');
  if (!x) return 'none';
  const id = x.createImageData(8, rows);
  const [r, g, b] = hexRgb(hex);
  for (let y = 0; y < rows; y++) {
    const t = y / (rows - 1);
    const p = t < solid ? 1 : 1 - (1 - end) * ((t - solid) / (1 - solid));
    for (let xx = 0; xx < 8; xx++) {
      const on = (B8[(y % 8) * 8 + xx] + 0.5) / 64 < p;
      const k = (y * 8 + xx) * 4;
      id.data[k] = r;
      id.data[k + 1] = g;
      id.data[k + 2] = b;
      id.data[k + 3] = on ? 255 : 0;
    }
  }
  x.putImageData(id, 0, 0);
  return `url(${c.toDataURL()})`;
}

/** Sets the fills as CSS variables; until then the text shows in solid colour (see .fills in globals.css). */
export function DitherFills() {
  useEffect(() => {
    const fills = {
      '--fill-bone': ditherFill(BONE, 112, 0.5, 0.14),
      '--fill-bone-sm': ditherFill(BONE, 36, 0.58, 0.3),
      '--fill-accent': ditherFill(ACCENT, 80, 0.45, 0.12),
      '--fill-accent-flat': ditherFill(ACCENT, 16, 0, 0.5),
    };
    if (Object.values(fills).includes('none')) return; // no 2D canvas: keep the solid-colour text
    const root = document.documentElement;
    for (const [name, value] of Object.entries(fills)) root.style.setProperty(name, value);
    root.classList.add('fills');
  }, []);
  return null;
}
