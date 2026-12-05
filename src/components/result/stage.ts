/* The 3D stage around the result poster: pointer tilt with idle drift, a moving sheen, and a dithered contact shadow. */
import { B8 } from '@/components/poster/dither';

interface TiltOptions {
  zone: HTMLElement;
  el: HTMLElement;
  glare?: HTMLElement | null;
  shadow?: HTMLElement | null;
  base?: string;
  maxX?: number;
  maxY?: number;
}

export interface Tilt {
  start: () => void;
  stop: () => void;
}

export function makeTilt({ zone, el, glare, shadow, base = '', maxX = 6, maxY = 9 }: TiltOptions): Tilt {
  let rx = 0;
  let ry = 0;
  let tX = 0;
  let tY = 0;
  let hover = false;
  let raf = 0;
  let running = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = el.getBoundingClientRect();
    tY = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.75)) * maxY;
    tX = -clamp((e.clientY - (r.top + r.height / 2)) / (r.height * 0.75)) * maxX;
    hover = true;
  };
  const onLeave = () => {
    hover = false;
  };

  const apply = () => {
    el.style.transform = `${base} rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    if (glare) {
      glare.style.background = `radial-gradient(110% 80% at ${(50 + ry * 6).toFixed(1)}% ${(35 - rx * 8).toFixed(1)}%, rgba(255,255,255,.13), rgba(255,255,255,.03) 40%, rgba(255,255,255,0) 65%)`;
    }
    if (shadow) {
      shadow.style.transform = `translateX(${(-ry * 5).toFixed(1)}px) scale(${(1 + Math.abs(ry) / 70).toFixed(3)}, ${(1 - rx / 30).toFixed(3)})`;
    }
  };

  const frame = (t: number) => {
    if (!running) return;
    if (!hover) {
      tX = Math.sin(t / 1700) * 1.8;
      tY = Math.cos(t / 2300) * 2.8;
    }
    rx += (tX - rx) * 0.07;
    ry += (tY - ry) * 0.07;
    apply();
    raf = requestAnimationFrame(frame);
  };

  return {
    start() {
      if (running) return;
      running = true;
      if (reduce) {
        rx = 1.5;
        ry = -2.5;
        apply();
        return;
      }
      zone.addEventListener('pointermove', onMove);
      zone.addEventListener('pointerleave', onLeave);
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
      zone.removeEventListener('pointermove', onMove);
      zone.removeEventListener('pointerleave', onLeave);
    },
  };
}

/** A contact shadow made of real Bayer pixels: density falls off with distance from the centre. */
export function paintShadow(c: HTMLCanvasElement): void {
  const w = 220;
  const h = 40;
  c.width = w;
  c.height = h;
  const x = c.getContext('2d');
  if (!x) return;
  const id = x.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let i = 0; i < w; i++) {
      const dx = (i - w / 2) / (w / 2);
      const dy = (y - h * 0.32) / (h * 0.68);
      const d = Math.sqrt(dx * dx + dy * dy);
      const p = Math.max(0, 1 - d) ** 1.4 * 0.92;
      const on = (B8[(y % 8) * 8 + (i % 8)] + 0.5) / 64 < p;
      const k = (y * w + i) * 4;
      id.data[k] = 2;
      id.data[k + 1] = 4;
      id.data[k + 2] = 3;
      id.data[k + 3] = on ? 235 : 0;
    }
  }
  x.putImageData(id, 0, 0);
}
