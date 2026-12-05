import type { NextRequest } from 'next/server';
import { getYear, type YearErrorCode } from '@/lib/get-year';
import { isValidUsername, normalizeUsername } from '@/lib/username';

type ErrorCode = YearErrorCode | 'invalid_username' | 'server_error';

const MESSAGES: Record<ErrorCode, string> = {
  invalid_username: "That isn't a valid GitHub username: letters, numbers and hyphens, up to 39 characters.",
  not_found: "We couldn't find that GitHub user. Organizations don't have contribution graphs.",
  rate_limited: 'GitHub asked us to slow down. Try again in a minute.',
  unavailable: "We couldn't reach GitHub just now. Try again in a minute.",
  server_error: 'Something went wrong on our side.',
};

const ERRORS: Record<ErrorCode, { status: number; cache: string }> = {
  invalid_username: { status: 400, cache: 'public, s-maxage=86400' },
  not_found: { status: 404, cache: 'public, s-maxage=600' },
  rate_limited: { status: 429, cache: 'public, s-maxage=60' },
  unavailable: { status: 503, cache: 'public, s-maxage=30' },
  server_error: { status: 500, cache: 'no-store' },
};

/** Viral traffic should be served by the CDN, not by GitHub's rate limit. */
const OK_CACHE = 'public, s-maxage=21600, stale-while-revalidate=86400';

function fail(code: ErrorCode): Response {
  const { status, cache } = ERRORS[code];
  return Response.json(
    { error: { code, message: MESSAGES[code] } },
    { status, headers: { 'Cache-Control': cache, ...(code === 'rate_limited' ? { 'Retry-After': '60' } : {}) } },
  );
}

export async function GET(_request: NextRequest, ctx: RouteContext<'/api/year/[username]'>): Promise<Response> {
  const { username } = await ctx.params;
  if (username.length > 100) return fail('invalid_username'); // no login is that long, even pasted as a URL
  const login = normalizeUsername(username);
  if (!isValidUsername(login)) return fail('invalid_username');

  try {
    const result = await getYear(login);
    if (!result.ok) return fail(result.code);
    return Response.json(result.stats, { headers: { 'Cache-Control': OK_CACHE } });
  } catch (error: unknown) {
    console.error('[yearbit] /api/year failed:', error instanceof Error ? error.message : error);
    return fail('server_error');
  }
}
