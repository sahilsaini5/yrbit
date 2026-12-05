'use client';

import { useEffect, useMemo, useRef } from 'react';
import { summary } from '@/components/poster/copy';
import { toPosterModel } from '@/components/poster/model';
import { renderPoster } from '@/components/poster/render';
import { revealPoster } from '@/components/poster/reveal';
import { H, W } from '@/components/poster/theme';
import { makeTilt } from '@/components/result/stage';
import type { YearStats } from '@/lib/types';

interface SamplePosterProps {
  stats: YearStats;
}

/** A real poster, taped to the page: printed when near, revealed when scrolled into view, tilting while visible. */
export function SamplePoster({ stats }: SamplePosterProps) {
  const model = useMemo(() => toPosterModel(stats), [stats]);
  const printRef = useRef<HTMLElement>(null);
  const posterRef = useRef<HTMLCanvasElement>(null);
  const revealRef = useRef<HTMLCanvasElement>(null);
  const glareRef = useRef<HTMLSpanElement>(null);

  // Print only once the figure is within a screen of the viewport (most visitors type and go),
  // then reveal it when a quarter of it is visible.
  useEffect(() => {
    const print = printRef.current;
    const poster = posterRef.current;
    const overlay = revealRef.current;
    if (!print || !poster || !overlay) return;
    let cancelled = false;
    let stopReveal = () => {};
    let revealIO: IntersectionObserver | null = null;
    poster.style.visibility = 'hidden';

    const renderIO = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        renderIO.disconnect();
        renderPoster(poster, model, () => cancelled)
          .then((result) => {
            if (!result || cancelled) return;
            poster.dataset.ready = 'true';
            revealIO = new IntersectionObserver(
              (seen) => {
                if (!seen.some((e) => e.isIntersecting)) return;
                revealIO?.disconnect();
                stopReveal = revealPoster(poster, overlay);
              },
              { threshold: 0.25 },
            );
            revealIO.observe(print);
          })
          .catch((error: unknown) => {
            console.error('[yearbit] Could not print the sample poster.', error);
            poster.style.visibility = '';
          });
      },
      { rootMargin: '100% 0px' },
    );
    renderIO.observe(print);

    return () => {
      cancelled = true;
      renderIO.disconnect();
      revealIO?.disconnect();
      stopReveal();
    };
  }, [model]);

  useEffect(() => {
    const print = printRef.current;
    if (!print) return;
    const tilt = makeTilt({ zone: print, el: print, glare: glareRef.current, base: 'perspective(1400px) rotate(-2.4deg)', maxX: 5, maxY: 7 });
    // Only animate while the print is on screen.
    const io = new IntersectionObserver((entries) => (entries.some((e) => e.isIntersecting) ? tilt.start() : tilt.stop()));
    io.observe(print);
    return () => {
      io.disconnect();
      tilt.stop();
    };
  }, []);

  return (
    <figure className="print" ref={printRef}>
      <span className="tape l" aria-hidden="true" />
      <span className="tape r" aria-hidden="true" />
      <canvas ref={posterRef} width={W} height={H} role="img" aria-label={`Sample print. ${summary(model)}`} />
      <canvas className="reveal" ref={revealRef} width={W} height={H} aria-hidden="true" hidden />
      <span className="glare" ref={glareRef} aria-hidden="true" />
    </figure>
  );
}
