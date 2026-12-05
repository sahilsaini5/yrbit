import 'server-only';
import { cacheLife, io } from 'next/cache';
import { cache } from 'react';
import { fetchYear, isCoolingDown } from './github';
import { computeStats } from './stats';
import type { YearStats } from './types';
import { yearRange } from './year';

export type YearErrorCode = 'not_found' | 'rate_limited' | 'unavailable';
export type YearResult = { ok: true; stats: YearStats } | { ok: false; code: YearErrorCode };

type Loaded = { kind: 'ok'; stats: YearStats } | { kind: 'not_found' };

/**
 * Cached per login and per UTC day. The day is only part of the key: it makes sure
 * yesterday's streak and Dec 31's "so far" numbers are never served the next day.
 *
 *   ok        → the `github` profile (refreshed every 6 h)
 *   not_found → 10 min (someone may be about to create the account)
 *
 * Failures are thrown, not returned, so they are never written to the cache: a GitHub
 * blip during a refresh can't replace a good entry, and a cold miss just tries again.
 */
async function loadYear(login: string, day: string): Promise<Loaded> {
  'use cache';
  void day;

  const now = new Date();
  const { from, to } = yearRange(now);
  try {
    const result = await fetchYear(login, from, to);
    if (result.kind === 'not_found') {
      cacheLife({ stale: 60, revalidate: 600, expire: 3600 });
      return { kind: 'not_found' };
    }
    cacheLife('github');
    return { kind: 'ok', stats: computeStats(result.user, now) };
  } catch (error: unknown) {
    // Logged here: production builds strip the message once it leaves this cache scope.
    console.error(`[yearbit] GitHub failed for "${login}": ${error instanceof Error ? error.message : String(error)}`);
    throw error;
  }
}

/**
 * The one place that asks for a year, shared by the API route and the pages.
 * Wrapped in React's cache so a page and its metadata share one lookup per request.
 */
export const getYear = cache(async function getYear(login: string): Promise<YearResult> {
  // Request-time from here on: the clock and the token are never read while prerendering a shell,
  // so a build without GITHUB_TOKEN still succeeds.
  await io();
  // A missing token is a deploy mistake: fail loudly as a 500, not as "GitHub is down".
  if (!process.env.GITHUB_TOKEN) {
    throw new Error('GITHUB_TOKEN is not set. Add it to .env.local, or to the Vercel project settings.');
  }
  const day = new Date().toISOString().slice(0, 10);
  try {
    const result = await loadYear(login.toLowerCase(), day);
    return result.kind === 'ok' ? { ok: true, stats: result.stats } : { ok: false, code: 'not_found' };
  } catch {
    // The error arrives redacted from the cache scope; the circuit breaker knows whether GitHub is limiting us.
    return { ok: false, code: isCoolingDown() ? 'rate_limited' : 'unavailable' };
  }
});
