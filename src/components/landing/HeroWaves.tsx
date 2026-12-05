'use client';

import { useEffect, useRef } from 'react';
import { PAPER } from '@/components/poster/theme';
import { mountWaves } from '@/components/waves';

/** The hero's live dithered waves (ditherwave), reacting to the pointer. Without WebGL2 the hero keeps plain paper. */
export function HeroWaves() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    return mountWaves(
      container,
      {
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
      },
      { still: reduce },
    );
  }, []);

  return <div ref={ref} className="hero-waves" aria-hidden="true" />;
}
