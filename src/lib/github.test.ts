import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

type GitHubModule = typeof import('./github');

const FROM = '2026-01-01T00:00:00.000Z';
const TO = '2026-12-05T12:00:00.000Z';
const NOW = new Date('2026-12-05T12:00:00Z');

const USER = {
  login: 'octo',
  name: null,
  avatarUrl: 'https://avatars.githubusercontent.com/u/1',
  createdAt: '2015-04-01T00:00:00Z',
  contributionsCollection: {
    totalCommitContributions: 1,
    totalPullRequestContributions: 0,
    totalIssueContributions: 0,
    totalPullRequestReviewContributions: 0,
    restrictedContributionsCount: 0,
    contributionCalendar: { totalContributions: 1, weeks: [] },
    commitContributionsByRepository: [],
  },
};

const fetchMock = vi.fn<typeof fetch>();
let gh: GitHubModule;

function reply(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return new Response(text, { status, headers: { 'content-type': 'application/json', ...headers } });
}

const call = () => gh.fetchYear('octo', FROM, TO);

/** The GitHubError reason a call fails with, or 'ok' / 'other'. */
const outcome = (): Promise<string> =>
  call().then(
    (r) => r.kind,
    (e: unknown) => (e instanceof gh.GitHubError ? e.reason : 'other'),
  );

const later = (ms: number) => vi.setSystemTime(new Date(NOW.getTime() + ms));

beforeEach(async () => {
  vi.resetModules(); // a fresh module, so the circuit breaker starts closed
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  vi.stubEnv('GITHUB_TOKEN', 'test-token');
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  gh = await import('./github');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('fetchYear — success', () => {
  it('returns the user and passes the login as a GraphQL variable, never in the query text', async () => {
    fetchMock.mockResolvedValue(reply({ data: { user: USER } }));
    await expect(call()).resolves.toEqual({ kind: 'ok', user: USER });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.github.com/graphql');
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>).Authorization).toBe('bearer test-token');
    const body = JSON.parse(String(init?.body)) as { query: string; variables: unknown };
    expect(body.variables).toEqual({ login: 'octo', from: FROM, to: TO });
    expect(body.query).not.toContain('octo');
    expect(body.query).toContain('isPrivate');
  });
});

describe('fetchYear — not found', () => {
  it('treats user: null with a NOT_FOUND error as not found (unknown logins and orgs)', async () => {
    fetchMock.mockResolvedValue(reply({ data: { user: null }, errors: [{ type: 'NOT_FOUND', message: 'Could not resolve' }] }));
    expect(await outcome()).toBe('not_found');
  });

  it('treats user: null with no errors as not found', async () => {
    fetchMock.mockResolvedValue(reply({ data: { user: null } }));
    expect(await outcome()).toBe('not_found');
  });

  it('does not mistake a malformed body for a missing user', async () => {
    for (const body of [{ data: {} }, { data: null }, {}, 'not json', '[]']) {
      fetchMock.mockResolvedValueOnce(reply(body));
      expect(await outcome(), JSON.stringify(body)).toBe('upstream');
    }
  });
});

describe('fetchYear — failures', () => {
  it('needs a token and does not call GitHub without one', async () => {
    vi.stubEnv('GITHUB_TOKEN', '');
    expect(await outcome()).toBe('config');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports a rejected token as a configuration problem', async () => {
    fetchMock.mockResolvedValueOnce(reply({ message: 'Bad credentials' }, 401));
    expect(await outcome()).toBe('config');
    fetchMock.mockResolvedValueOnce(reply({ message: 'Resource not accessible by personal access token' }, 403));
    expect(await outcome()).toBe('config');
  });

  it('recognises every shape of rate limit', async () => {
    const limited = [
      () => reply({ message: 'Too many requests' }, 429),
      () => reply({ message: 'API rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0' }),
      () => reply({ message: 'slow down' }, 403, { 'retry-after': '30' }),
      () => reply({ message: 'You have exceeded a secondary rate limit.' }, 403),
      () => reply({ data: { user: null }, errors: [{ type: 'RATE_LIMITED', message: 'API rate limit exceeded' }] }),
    ];
    for (const make of limited) {
      vi.resetModules();
      gh = await import('./github');
      fetchMock.mockResolvedValueOnce(make());
      expect(await outcome()).toBe('rate_limited');
    }
  });

  it('reports server errors, network errors, GraphQL errors and incomplete users as upstream', async () => {
    fetchMock.mockResolvedValueOnce(reply('Bad gateway', 502));
    expect(await outcome()).toBe('upstream');
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect(await outcome()).toBe('upstream');
    fetchMock.mockResolvedValueOnce(reply({ data: { user: null }, errors: [{ type: 'INTERNAL', message: 'Something went wrong' }] }));
    expect(await outcome()).toBe('upstream');
    fetchMock.mockResolvedValueOnce(reply({ data: { user: { login: 'octo' } } }));
    expect(await outcome()).toBe('upstream');
    const noTotals = { ...USER, contributionsCollection: { ...USER.contributionsCollection, totalCommitContributions: undefined } };
    fetchMock.mockResolvedValueOnce(reply({ data: { user: noTotals } }));
    expect(await outcome()).toBe('upstream');
  });
});

describe('fetchYear — circuit breaker', () => {
  it('stops calling GitHub while it is limiting us, then tries again', async () => {
    fetchMock.mockResolvedValueOnce(reply({ message: 'Too many requests' }, 429, { 'retry-after': '120' }));
    expect(await outcome()).toBe('rate_limited');
    expect(gh.isCoolingDown()).toBe(true);

    later(119_000);
    expect(await outcome()).toBe('rate_limited');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    later(121_000);
    expect(gh.isCoolingDown()).toBe(false);
    fetchMock.mockResolvedValueOnce(reply({ data: { user: USER } }));
    expect(await outcome()).toBe('ok');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('waits for the reset time when the hourly budget is spent', async () => {
    const reset = String(NOW.getTime() / 1000 + 600);
    fetchMock.mockResolvedValueOnce(
      reply({ data: null, errors: [{ type: 'RATE_LIMITED' }] }, 200, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': reset }),
    );
    expect(await outcome()).toBe('rate_limited');
    later(599_000);
    expect(gh.isCoolingDown()).toBe(true);
    later(601_000);
    expect(gh.isCoolingDown()).toBe(false);
  });

  it('backs off for a minute when GitHub gives no hint', async () => {
    fetchMock.mockResolvedValueOnce(reply({ message: 'You have exceeded a secondary rate limit.' }, 403));
    await outcome();
    later(59_000);
    expect(gh.isCoolingDown()).toBe(true);
    later(61_000);
    expect(gh.isCoolingDown()).toBe(false);
  });

  it('never backs off for more than 15 minutes', async () => {
    fetchMock.mockResolvedValueOnce(reply({ message: 'Too many requests' }, 429, { 'retry-after': '7200' }));
    await outcome();
    later(15 * 60_000 + 1_000);
    expect(gh.isCoolingDown()).toBe(false);
  });

  it('is not tripped by ordinary failures', async () => {
    fetchMock.mockResolvedValueOnce(reply('Bad gateway', 502));
    await outcome();
    expect(gh.isCoolingDown()).toBe(false);
  });
});
