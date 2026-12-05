'use client';

import { useEffect, useRef, useState } from 'react';
import { ACCENT, PAPER } from '@/components/poster/theme';
import { usePathLogin } from './usePathLogin';
import { mountWaves } from './waves';

const STEPS = ['Reading 2026 from GitHub', 'Counting streaks & best days', 'Halftoning 53 weeks', 'Setting type', 'Trimming the edges'];
const BARS = 32;

/** The dithered loading state: a halftone plate running through the press. Ported from the preview. */
export function PressLoader() {
  const login = usePathLogin();
  const [tick, setTick] = useState(0);
  const [fallback, setFallback] = useState(false);
  const wavesRef = useRef<HTMLDivElement>(null);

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
    const container = wavesRef.current;
    if (!container) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return mountWaves(
      container,
      {
        mode: 'dots',
        waveColor: ACCENT,
        baseColor: PAPER,
        pixelSize: 5,
        colorNum: 2,
        waveSpeed: 0.16,
        waveFrequency: 3.2,
        waveAmplitude: 0.42,
        enableMouseInteraction: false,
        disableAnimation: reduce,
      },
      { still: reduce, onFail: () => setFallback(true) },
    );
  }, []);

  const step = Math.min(STEPS.length - 1, Math.floor(tick / 6));
  const filled = Math.min(BARS - 1, tick);
  const who = login ? `@${login}` : 'Your year';

  return (
    <div className="press">
      <p className="sr-only" role="status">
        Printing {login ? `@${login}'s` : 'your'} 2026 on GitHub…
      </p>
      <div className="press-card" aria-hidden="true">
        <div className={`plate${fallback ? ' fallback' : ''}`}>
          <div className="plate-waves" ref={wavesRef} />
          <div className="plate-meta">
            <p className="kicker">Printing · Vol. 2026</p>
            <p className="who">{who}</p>
          </div>
        </div>
        <ol className="press-steps">
          {STEPS.map((label, i) => (
            <li key={label} className={i < step ? 'done' : i === step ? 'on' : undefined}>
              {label}
            </li>
          ))}
        </ol>
        <div className="press-bar">
          {Array.from({ length: BARS }, (_, i) => (
            <i key={i} className={i < filled ? 'on' : undefined} />
          ))}
        </div>
      </div>
    </div>
  );
}
