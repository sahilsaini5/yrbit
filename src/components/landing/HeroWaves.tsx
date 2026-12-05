'use client';

import { useEffect, useRef } from 'react';
import { loadDitherwave } from '@/components/poster/dither';
import { PAPER } from '@/components/poster/theme';

/** The hero's live dithered waves (ditherwave), reacting to the pointer. */
export function HeroWaves() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let alive = true;
    let handle: { destroy: () => void } | null = null;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    void loadDitherwave().then((dw) => {
      const target = ref.current;
      if (!alive || !dw || !target) return;
      try {
        handle = dw.createDitheredWaves(target, {
          waveColor: '#1E7A42',
          baseColor: PAPER,
          pixelSize: 4,
          colorNum: 3,
          waveSpeed: 0.035,
          waveFrequency: 2.6,
          waveAmplitude: 0.38,
          enableMouseInteraction: !reduce,
          mouseRadius: 0.5,
          disableAnimation: reduce,
        });
      } catch {
        handle = null; // no WebGL2: the hero keeps its plain paper
      }
    });
    return () => {
      alive = false;
      handle?.destroy();
    };
  }, []);

  return <canvas ref={ref} className="hero-waves" aria-hidden="true" />;
}
