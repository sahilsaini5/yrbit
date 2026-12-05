'use client';

import { useEffect, useRef, useState } from 'react';
import { loadDitherwave } from '@/components/poster/dither';
import { ACCENT, PAPER } from '@/components/poster/theme';
import { usePathLogin } from './usePathLogin';

const STEPS = ['Reading 2026 from GitHub', 'Counting streaks & best days', 'Halftoning 53 weeks', 'Setting type', 'Trimming the edges'];
const BARS = 32;

/** The dithered loading state: a halftone plate running through the press. Ported from the preview. */
export function PressLoader() {
  const login = usePathLogin();
  const [tick, setTick] = useState(0);
  const [fallback, setFallback] = useState(false);
  const wavesRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let t = 0;
    const timer = setInterval(() => {
      t += 1;
      setTick(t);
      if (t >= BARS) clearInterval(timer); // fully inked: stop re-rendering
    }, 62);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let alive = true;
    let handle: { destroy: () => void } | null = null;
    void loadDitherwave().then((dw) => {
      const target = wavesRef.current;
      if (!alive || !target) return;
      if (!dw) {
        setFallback(true);
        return;
      }
      try {
        handle = dw.createDitheredWaves(target, {
          mode: 'dots',
          waveColor: ACCENT,
          baseColor: PAPER,
          pixelSize: 5,
          colorNum: 2,
          waveSpeed: 0.16,
          waveFrequency: 3.2,
          waveAmplitude: 0.42,
          enableMouseInteraction: false,
          disableAnimation: matchMedia('(prefers-reduced-motion: reduce)').matches,
        });
      } catch {
        setFallback(true);
      }
    });
    return () => {
      alive = false;
      handle?.destroy();
    };
  }, []);

  const step = Math.min(STEPS.length - 1, Math.floor(tick / 6));
  const filled = Math.min(BARS - 1, tick);

  return (
    <div className="press" role="status" aria-live="polite">
      <div className="press-card">
        <div className={`plate${fallback ? ' fallback' : ''}`}>
          <canvas ref={wavesRef} aria-hidden="true" />
          <div className="plate-meta">
            <p className="kicker">Printing · Vol. 2026</p>
            <p className="who">{login ? `@${login}` : 'Your year'}</p>
          </div>
        </div>
        <ol className="press-steps">
          {STEPS.map((label, i) => (
            <li key={label} className={i < step ? 'done' : i === step ? 'on' : undefined}>
              {label}
            </li>
          ))}
        </ol>
        <div className="press-bar" aria-hidden="true">
          {Array.from({ length: BARS }, (_, i) => (
            <i key={i} className={i < filled ? 'on' : undefined} />
          ))}
        </div>
      </div>
    </div>
  );
}
