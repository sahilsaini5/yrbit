'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { caption, socialCaption, summary } from '@/components/poster/copy';
import { loadDitherwave } from '@/components/poster/dither';
import { downloadPoster } from '@/components/poster/export';
import { toPosterModel } from '@/components/poster/model';
import { renderPoster } from '@/components/poster/render';
import { revealPoster } from '@/components/poster/reveal';
import { H, PAPER, W } from '@/components/poster/theme';
import type { YearStats } from '@/lib/types';
import { CopyButton } from './CopyButton';
import { makeTilt, paintShadow } from './stage';

interface ResultViewProps {
  stats: YearStats;
}

const noSubscribe = () => () => {};
/** The site's own origin, so shared links work on localhost, previews and production alike. */
const useOrigin = () => useSyncExternalStore(noSubscribe, () => window.location.origin, () => '');

export function ResultView({ stats }: ResultViewProps) {
  const model = useMemo(() => toPosterModel(stats), [stats]);
  const origin = useOrigin();
  const shareUrl = `${origin}/${model.login}`;

  const zoneRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const posterRef = useRef<HTMLCanvasElement>(null);
  const revealRef = useRef<HTMLCanvasElement>(null);
  const glareRef = useRef<HTMLSpanElement>(null);
  const shadowRef = useRef<HTMLCanvasElement>(null);
  const floorRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [saved, setSaved] = useState<'idle' | 'saved' | 'failed'>('idle');
  const savedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(savedTimer.current), []);

  const download = async () => {
    const poster = posterRef.current;
    if (!poster || !ready) return;
    try {
      await downloadPoster(poster, model.login);
      setSaved('saved');
    } catch (error: unknown) {
      console.error('[yearbit] Download failed.', error);
      setSaved('failed');
    }
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved('idle'), 1800);
  };

  // Print the poster, then let it materialise.
  useEffect(() => {
    const poster = posterRef.current;
    const overlay = revealRef.current;
    if (!poster || !overlay) return;
    let cancelled = false;
    let stopReveal = () => {};
    poster.style.visibility = 'hidden';
    delete poster.dataset.ready;

    renderPoster(poster, model, () => cancelled)
      .then((result) => {
        if (!result || cancelled) return;
        poster.dataset.engine = result.engine;
        poster.dataset.ready = 'true';
        setReady(true);
        stopReveal = revealPoster(poster, overlay);
      })
      .catch((error: unknown) => {
        console.error('[yearbit] Could not print the poster.', error);
        poster.style.visibility = '';
      });

    return () => {
      cancelled = true;
      stopReveal();
    };
  }, [model]);

  // The stage: tilt, sheen, shadow, and a live dithered floor.
  useEffect(() => {
    const zone = zoneRef.current;
    const el = tiltRef.current;
    if (!zone || !el) return;
    const tilt = makeTilt({ zone, el, glare: glareRef.current, shadow: shadowRef.current, base: 'perspective(1300px)', maxX: 7, maxY: 11 });
    tilt.start();
    if (shadowRef.current) paintShadow(shadowRef.current);

    let alive = true;
    let floor: { destroy: () => void } | null = null;
    let still = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const freeFloor = () => {
      floor?.destroy();
      floor = null;
      floorRef.current?.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    };
    void loadDitherwave().then((dw) => {
      const target = floorRef.current;
      if (!alive || !dw || !target) return;
      try {
        floor = dw.createDitheredWaves(target, {
          waveColor: '#17633A',
          baseColor: PAPER,
          pixelSize: 3,
          colorNum: 3,
          waveSpeed: 0.05,
          waveFrequency: 2.2,
          waveAmplitude: 0.4,
          enableMouseInteraction: false,
          pixelRatio: 1,
          disableAnimation: reduce,
        });
        // Reduced motion: the shader would still redraw every frame. Keep one frame on screen and stop it.
        if (reduce) still = requestAnimationFrame(() => (still = requestAnimationFrame(() => floor?.destroy())));
      } catch {
        floor = null; // no WebGL2: the stage simply has no floor
      }
    });

    return () => {
      alive = false;
      cancelAnimationFrame(still);
      tilt.stop();
      freeFloor();
    };
  }, []);

  return (
    <div className="result" ref={zoneRef}>
      <div className="floor" aria-hidden="true">
        <canvas ref={floorRef} />
      </div>
      <div className="poster-wrap">
        <canvas className="stage-shadow" ref={shadowRef} aria-hidden="true" />
        <div className="tilt" ref={tiltRef}>
          <canvas id="poster" ref={posterRef} width={W} height={H} role="img" aria-label={summary(model)} />
          <canvas className="reveal" ref={revealRef} width={W} height={H} aria-hidden="true" hidden />
          <span className="glare" ref={glareRef} aria-hidden="true" />
        </div>
      </div>

      <aside className="panel">
        <p className="kicker">
          <span className="dot" />
          Print ready · 1080 × 1350
        </p>
        <h1 className="panel-title">
          <span className="at">@{model.login}</span>
          <br />
          in 2026{model.isPartial && <> <em>so far</em></>}
        </h1>
        <p className="cap">{caption(model)}</p>
        <div className="actions">
          <button type="button" className="btn primary" onClick={download} disabled={!ready} aria-busy={!ready}>
            <span aria-live="polite">
              {!ready ? 'Printing…' : saved === 'saved' ? 'Saved ✓' : saved === 'failed' ? 'Try again' : 'Download PNG'}
            </span>
            {ready && saved === 'idle' && <span aria-hidden="true">↓</span>}
          </button>
          <CopyButton text={shareUrl} label="Copy link" />
        </div>
        <div className="url">
          <b>{origin ? `${new URL(origin).host}/${model.login}` : `/${model.login}`}</b>
          <span>shareable</span>
        </div>
        <hr className="rule" />
        <div className="mini">
          <span>Caption, if you want one</span>
          <CopyButton text={socialCaption(model)} label="Copy" className="mini-btn" />
        </div>
        <p className="social">{socialCaption(model)}</p>
        <Link className="back" href="/">
          ← Print another year
        </Link>
      </aside>
    </div>
  );
}
