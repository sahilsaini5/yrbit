import 'server-only';
import type { RawUser } from './types';

const ENDPOINT = 'https://api.github.com/graphql';

// Field names verified against GitHub's GraphQL schema (introspection, 2026-12-05).
const QUERY = /* GraphQL */ `
  query Year($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      login
      name
      avatarUrl
      createdAt
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        totalPullRequestReviewContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
              weekday
            }
          }
        }
        commitContributionsByRepository(maxRepositories: 100) {
          repository {
            nameWithOwner
            stargazerCount
            isPrivate
            primaryLanguage {
              name
              color
            }
          }
          contributions {
            totalCount
          }
        }
      }
    }
  }
`;

export type GitHubFailure = 'rate_limited' | 'upstream' | 'config';

/** Transient or configuration failures. "User not found" is a normal result, not an error. */
export class GitHubError extends Error {
  constructor(
    readonly reason: GitHubFailure,
    message: string,
  ) {
    super(message);
    this.name = 'GitHubError';
  }
}

export type FetchYearResult = { kind: 'ok'; user: RawUser } | { kind: 'not_found' };

interface GraphQLError {
  type?: string;
  message?: string;
}

interface GraphQLResponse {
  data?: { user?: RawUser | null } | null;
  errors?: GraphQLError[];
}

/* ------------------------------------------------------------------ *
 * Circuit breaker: once GitHub says "slow down", stop asking until it
 * says we may, instead of spending more requests on refusals. GitHub can
 * block integrations that keep calling while limited. Per server instance,
 * so it is best-effort, which is all a single shared token needs.
 * ------------------------------------------------------------------ */

const MIN_BACKOFF_MS = 1_000;
const DEFAULT_BACKOFF_MS = 60_000;
const MAX_BACKOFF_MS = 15 * 60_000;
let coolingUntil = 0;

/** True while GitHub has asked us to back off. */
export function isCoolingDown(): boolean {
  return Date.now() < coolingUntil;
}

/** GitHub's guidance: honour retry-after; else, if the budget is spent, wait for the reset; else wait a minute. */
function backoffMs(res: Response): number {
  const retryAfter = Number(res.headers.get('retry-after'));
  if (retryAfter > 0) return retryAfter * 1000;
  const reset = Number(res.headers.get('x-ratelimit-reset'));
  if (res.headers.get('x-ratelimit-remaining') === '0' && reset > 0) return reset * 1000 - Date.now();
  return DEFAULT_BACKOFF_MS;
}

function rateLimited(res: Response, detail: string): GitHubError {
  const wait = Math.min(Math.max(backoffMs(res), MIN_BACKOFF_MS), MAX_BACKOFF_MS);
  coolingUntil = Date.now() + wait;
  return new GitHubError('rate_limited', `${detail}; backing off ${Math.round(wait / 1000)}s`);
}

/* ------------------------------------------------------------------ */

function isGraphQLResponse(value: unknown): value is GraphQLResponse {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && ('data' in value || 'errors' in value);
}

function looksLikeUser(value: unknown): value is RawUser {
  if (typeof value !== 'object' || value === null) return false;
  const u = value as Partial<RawUser>;
  const c = u.contributionsCollection;
  return (
    typeof u.login === 'string' &&
    typeof u.avatarUrl === 'string' &&
    typeof c?.totalCommitContributions === 'number' &&
    typeof c.totalPullRequestContributions === 'number' &&
    typeof c.totalIssueContributions === 'number' &&
    typeof c.totalPullRequestReviewContributions === 'number' &&
    typeof c.restrictedContributionsCount === 'number' &&
    typeof c.contributionCalendar?.totalContributions === 'number' &&
    Array.isArray(c.contributionCalendar.weeks) &&
    Array.isArray(c.commitContributionsByRepository)
  );
}

/** One GraphQL call for everything the poster needs. Server-only: the token never leaves here. */
export async function fetchYear(login: string, from: string, to: string): Promise<FetchYearResult> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubError('config', 'GITHUB_TOKEN is not set');
  if (isCoolingDown()) throw new GitHubError('rate_limited', 'Still backing off after a GitHub rate limit');

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'yearbit',
      },
      body: JSON.stringify({ query: QUERY, variables: { login, from, to } }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error: unknown) {
    throw new GitHubError('upstream', `GitHub request failed: ${error instanceof Error ? error.message : 'unknown'}`);
  }

  if (res.status === 401) throw new GitHubError('config', 'GitHub rejected GITHUB_TOKEN (401)');
  if (res.status === 429) throw rateLimited(res, 'GitHub rate limit (429)');
  if (res.status === 403) {
    // Secondary rate limits are 403s, sometimes without headers; any other 403 means the token itself is refused.
    const text = await res.text().catch(() => '');
    const limited = res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after') || /rate limit/i.test(text);
    if (limited) throw rateLimited(res, 'GitHub rate limit (403)');
    throw new GitHubError('config', `GitHub refused GITHUB_TOKEN (403): ${text.slice(0, 160)}`);
  }
  if (!res.ok) throw new GitHubError('upstream', `GitHub responded ${res.status}`);

  const body: unknown = await res.json().catch(() => null);
  if (!isGraphQLResponse(body)) throw new GitHubError('upstream', 'Unexpected GitHub response');

  const types = (body.errors ?? []).map((e) => e.type);
  if (types.includes('RATE_LIMITED')) throw rateLimited(res, 'GitHub GraphQL rate limit');

  const user = body.data?.user;
  // Unknown logins and organizations both come back as user: null (+ a NOT_FOUND error).
  // A body with no user key at all is malformed, not "not found".
  if (!user && types.includes('NOT_FOUND')) return { kind: 'not_found' };
  if (user === null && types.length === 0) return { kind: 'not_found' };
  if (!user && body.errors?.length) {
    throw new GitHubError('upstream', `GitHub GraphQL error: ${body.errors[0]?.message ?? 'unknown'}`);
  }
  if (!looksLikeUser(user)) throw new GitHubError('upstream', 'GitHub returned an incomplete user');

  return { kind: 'ok', user };
}
