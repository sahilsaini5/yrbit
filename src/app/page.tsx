import { io } from 'next/cache';
import type { CSSProperties } from 'react';
import { Suspense } from 'react';
import { HeroWaves } from '@/components/landing/HeroWaves';
import { SamplePoster } from '@/components/landing/SamplePoster';
import { UsernameForm } from '@/components/landing/UsernameForm';
import { getYear } from '@/lib/get-year';

const SAMPLE_LOGIN = 'sahilsaini5';
const rise = (i: number) => ({ '--i': i }) as CSSProperties;
const TICKER = ['53 weeks', '365 days', 'one poster', 'halftone 15°', 'no sign-in', 'public data only', 'printed in 2026', 'dithered with ditherwave'];

export default function Home() {
  return (
    <main>
      <section className="hero">
        <HeroWaves />
        <span className="reg tl" aria-hidden="true">
          <i />
        </span>
        <span className="reg tr" aria-hidden="true">
          <i />
        </span>
        <div className="hero-inner">
          <p className="kicker rise" style={rise(0)}>
            <span className="dot" />
            Vol. 2026 — an annual report on your code
          </p>
          <h1 className="wordmark rise" style={rise(1)} aria-label="yearbit">
            <span className="y" aria-hidden="true">
              year
            </span>
            <span className="b" aria-hidden="true">
              bit
            </span>
            <span className="caret" aria-hidden="true" />
          </h1>
          <p className="pitch rise" style={rise(2)}>
            Your 2026 on GitHub, <em>printed.</em>
          </p>
          <UsernameForm />
        </div>
        <div className="hero-foot rise" style={rise(5)}>
          <span>Nº 001 — a weekend press</span>
          <a href="#sample">↓ See a sample print</a>
          <span>1080 × 1350 · PNG</span>
        </div>
      </section>

      <div className="ticker-clip" aria-hidden="true">
        <div className="ticker">
          <div className="ticker-track">
            {[0, 1].map((copy) =>
              TICKER.map((t) => (
                <span key={`${copy}-${t}`}>
                  {t}
                  <i>✳</i>
                </span>
              )),
            )}
          </div>
        </div>
      </div>

      <section className="sample" id="sample">
        <Suspense fallback={<div className="print print-empty" aria-hidden="true" />}>
          <Sample />
        </Suspense>
        <div className="sample-copy">
          <p className="kicker">
            <span className="dot" />
            Sample print — @{SAMPLE_LOGIN}
          </p>
          <h2 className="h2">
            Fifty-three weeks, <em>halftoned.</em>
          </h2>
          <ul className="spec">
            <li>
              <span>A</span>
              <span>
                <b>Your contribution grid as a print plate.</b> Every day inked through ditherwave&apos;s halftone screen at 15°.
              </span>
            </li>
            <li>
              <span>B</span>
              <span>
                <b>The numbers that matter.</b> Longest streak, best day, busiest month, top languages and repos.
              </span>
            </li>
            <li>
              <span>C</span>
              <span>
                <b>1080 × 1350 portrait.</b> Sized for the LinkedIn and Instagram feed, no cropping.
              </span>
            </li>
            <li>
              <span>D</span>
              <span>
                <b>Typeset in Kode Mono &amp; Martian Mono.</b> One ink, one paper, no dashboards.
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section className="how" id="how">
        <h2 className="kicker how-kicker">
          <span className="dot" />
          How it works
        </h2>
        <div className="steps">
          <div className="step">
            <span className="num">01</span>
            <h3>Type a username</h3>
            <p>Any public GitHub account. No sign-in, no tokens, nothing stored.</p>
          </div>
          <div className="step">
            <span className="num">02</span>
            <h3>We read the year</h3>
            <p>Public contributions from GitHub&apos;s API, crunched server-side and cached for six hours.</p>
          </div>
          <div className="step">
            <span className="num">03</span>
            <h3>Download &amp; post</h3>
            <p>
              A full-resolution PNG, ready for LinkedIn or X. Your link works too: yearbit/<i>you</i>.
            </p>
          </div>
        </div>
      </section>

      <footer className="foot">
        <span>
          yearbit — an open-source weekend build by{' '}
          <a href="https://github.com/sahilsaini5" target="_blank" rel="noopener noreferrer">
            @sahilsaini5
          </a>
        </span>
        <span>
          dithered with{' '}
          <a href="https://www.npmjs.com/package/ditherwave" target="_blank" rel="noopener noreferrer">
            ditherwave
          </a>{' '}
          · MIT
        </span>
      </footer>
    </main>
  );
}

/** The sample is a real poster: @sahilsaini5's year, from the same cached data as everyone else's. */
async function Sample() {
  await io(); // request-time only, like the poster pages
  // getYear only throws when the token is missing; the landing page should still work without it.
  const result = process.env.GITHUB_TOKEN ? await getYear(SAMPLE_LOGIN) : null;
  return result?.ok ? <SamplePoster stats={result.stats} /> : <div className="print print-empty" aria-hidden="true" />;
}
