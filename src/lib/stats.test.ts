import { describe, expect, it } from 'vitest';
import { computeStats } from './stats';
import type { ContributionLevel, RawRepoContribution, RawUser } from './types';

/* ---------- fixture helpers ---------- */

const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const LEVELS: ContributionLevel[] = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

/** counts[i] = contributions on 2026-01-01 + i days. Builds GitHub-shaped Sunday-first weeks. */
function rawUser(counts: number[], opts: { repos?: RawRepoContribution[]; restricted?: number; total?: number } = {}): RawUser {
  const start = Date.UTC(2026, 0, 1);
  const days = counts.map((c, i) => {
    const t = start + i * DAY;
    return { date: iso(t), contributionCount: c, contributionLevel: LEVELS[Math.min(4, c)], weekday: new Date(t).getUTCDay() };
  });
  const weeks: { contributionDays: typeof days }[] = [];
  for (const d of days) {
    if (!weeks.length || d.weekday === 0) weeks.push({ contributionDays: [] });
    weeks[weeks.length - 1].contributionDays.push(d);
  }
  const sum = counts.reduce((a, b) => a + b, 0);
  return {
    login: 'octo',
    name: 'Octo Cat',
    avatarUrl: 'https://avatars.githubusercontent.com/u/1',
    createdAt: '2015-04-01T00:00:00Z',
    contributionsCollection: {
      totalCommitContributions: 10,
      totalPullRequestContributions: 3,
      totalIssueContributions: 2,
      totalPullRequestReviewContributions: 4,
      restrictedContributionsCount: opts.restricted ?? 0,
      contributionCalendar: { totalContributions: opts.total ?? sum, weeks },
      commitContributionsByRepository: opts.repos ?? [],
    },
  };
}

const repo = (
  nameWithOwner: string,
  commits: number,
  language: string | null,
  stars = 0,
  color: string | null = '#123456',
  isPrivate = false,
): RawRepoContribution => ({
  repository: { nameWithOwner, stargazerCount: stars, isPrivate, primaryLanguage: language ? { name: language, color } : null },
  contributions: { totalCount: commits },
});

/** counts covering Jan 1 → the given day (inclusive), all zero unless set */
function year(throughISO: string, set: Record<string, number> = {}) {
  const n = Math.round((Date.parse(throughISO + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / DAY) + 1;
  const counts = new Array(n).fill(0);
  for (const [d, c] of Object.entries(set)) counts[Math.round((Date.parse(d + 'T00:00:00Z') - Date.UTC(2026, 0, 1)) / DAY)] = c;
  return counts;
}

const DEC5 = new Date('2026-12-05T15:30:00Z');

/* ---------- tests ---------- */

describe('computeStats — empty year', () => {
  const s = computeStats(rawUser(year('2026-12-05')), DEC5);

  it('reports zeros and nulls instead of inventing data', () => {
    expect(s.totalContributions).toBe(0);
    expect(s.activeDays).toBe(0);
    expect(s.longestStreak).toBeNull();
    expect(s.currentStreak).toEqual({ days: 0, start: null });
    expect(s.busiestMonth).toBeNull();
    expect(s.busiestWeekday).toBeNull();
    expect(s.bestDay).toBeNull();
    expect(s.topLanguages).toEqual([]);
    expect(s.topRepos).toEqual([]);
  });

  it('knows the year is partial and how far into it we are', () => {
    expect(s.isPartialYear).toBe(true);
    expect(s.daysElapsed).toBe(339); // Jan 1 → Dec 5
    expect(s.days).toHaveLength(339);
    expect(s.range).toEqual({ from: '2026-01-01T00:00:00.000Z', to: '2026-12-05T15:30:00.000Z' });
  });
});

describe('computeStats — a single contribution', () => {
  const s = computeStats(rawUser(year('2026-12-05', { '2026-03-14': 1 })), DEC5);

  it('counts one active day, a 1-day streak and that best day', () => {
    expect(s.totalContributions).toBe(1);
    expect(s.activeDays).toBe(1);
    expect(s.longestStreak).toEqual({ days: 1, start: '2026-03-14', end: '2026-03-14' });
    expect(s.bestDay).toEqual({ date: '2026-03-14', contributions: 1 });
    expect(s.busiestMonth).toEqual({ month: 3, contributions: 1 });
    expect(s.busiestWeekday).toEqual({ weekday: 6, contributions: 1, share: 1 }); // 2026-03-14 is a Saturday
  });
});

describe('computeStats — streaks', () => {
  it('finds the longest run across a month boundary', () => {
    const s = computeStats(rawUser(year('2026-12-05', {
      '2026-01-30': 1, '2026-01-31': 2, '2026-02-01': 1, '2026-02-02': 5, // 4 days
      '2026-06-10': 1, '2026-06-11': 1, // 2 days
    })), DEC5);
    expect(s.longestStreak).toEqual({ days: 4, start: '2026-01-30', end: '2026-02-02' });
  });

  it('keeps the earliest run when two are equally long', () => {
    const s = computeStats(rawUser(year('2026-12-05', {
      '2026-02-01': 1, '2026-02-02': 1, '2026-02-03': 1,
      '2026-07-01': 9, '2026-07-02': 9, '2026-07-03': 9,
    })), DEC5);
    expect(s.longestStreak).toEqual({ days: 3, start: '2026-02-01', end: '2026-02-03' });
  });

  it('treats a missing date in the calendar as a break', () => {
    const raw = rawUser(year('2026-12-05', { '2026-04-01': 1, '2026-04-02': 1, '2026-04-03': 1 }));
    // drop 2026-04-02 from the calendar entirely
    for (const w of raw.contributionsCollection.contributionCalendar.weeks) {
      w.contributionDays = w.contributionDays.filter((d) => d.date !== '2026-04-02');
    }
    expect(computeStats(raw, DEC5).longestStreak).toEqual({ days: 1, start: '2026-04-01', end: '2026-04-01' });
  });

  it('includes today in the current streak when today has contributions', () => {
    const s = computeStats(rawUser(year('2026-12-05', { '2026-12-03': 1, '2026-12-04': 2, '2026-12-05': 1 })), DEC5);
    expect(s.currentStreak).toEqual({ days: 3, start: '2026-12-03' });
  });

  it("doesn't break the current streak just because today is still empty", () => {
    const s = computeStats(rawUser(year('2026-12-05', { '2026-12-02': 1, '2026-12-03': 1, '2026-12-04': 4 })), DEC5);
    expect(s.currentStreak).toEqual({ days: 3, start: '2026-12-02' });
  });

  it('reports no current streak after a missed day', () => {
    const s = computeStats(rawUser(year('2026-12-05', { '2026-12-01': 1, '2026-12-02': 1 })), DEC5);
    expect(s.currentStreak).toEqual({ days: 0, start: null });
  });
});

describe('computeStats — busiest month, weekday, best day', () => {
  const s = computeStats(rawUser(year('2026-12-05', {
    '2026-02-10': 4, '2026-02-11': 4, // Feb = 8 (Tue, Wed)
    '2026-05-05': 8,                  // May = 8 (Tue) → tie with Feb, Feb is earlier
    '2026-09-01': 2,                  // Tue
  })), DEC5);

  it('breaks month ties towards the earlier month', () => {
    expect(s.busiestMonth).toEqual({ month: 2, contributions: 8 });
  });

  it('sums by weekday and reports its share of the year', () => {
    // Tuesdays: 4 + 8 + 2 = 14 of 18
    expect(s.busiestWeekday?.weekday).toBe(2);
    expect(s.busiestWeekday?.contributions).toBe(14);
    expect(s.busiestWeekday?.share).toBeCloseTo(14 / 18);
  });

  it('breaks best-day ties towards the earlier date', () => {
    const t = computeStats(rawUser(year('2026-12-05', { '2026-03-01': 7, '2026-08-01': 7 })), DEC5);
    expect(t.bestDay).toEqual({ date: '2026-03-01', contributions: 7 });
  });
});

describe('computeStats — languages and repos', () => {
  const repos = [
    repo('octo/web', 120, 'TypeScript', 40, '#3178c6'),
    repo('octo/api', 60, 'Go', 10, '#00ADD8'),
    repo('octo/site', 30, 'TypeScript', 500),
    repo('octo/notes', 25, null, 2),
    repo('octo/cli', 15, 'Rust', 7, '#dea584'),
    repo('octo/zig-toy', 5, 'Zig', 1),
  ];
  const s = computeStats(rawUser(year('2026-12-05', { '2026-01-02': 1 }), { repos }), DEC5);

  it('weights languages by commits and ignores repos without a language', () => {
    // languaged commits: TS 150, Go 60, Rust 15, Zig 5 → 230
    expect(s.topLanguages.map((l) => l.name)).toEqual(['TypeScript', 'Go', 'Rust']);
    expect(s.topLanguages[0]).toEqual({ name: 'TypeScript', color: '#3178c6', commits: 150, share: 150 / 230 });
    expect(s.topLanguages[1].share).toBeCloseTo(60 / 230);
  });

  it('ranks the top 3 repos by commits', () => {
    expect(s.topRepos).toEqual([
      { nameWithOwner: 'octo/web', commits: 120, stars: 40, language: 'TypeScript' },
      { nameWithOwner: 'octo/api', commits: 60, stars: 10, language: 'Go' },
      { nameWithOwner: 'octo/site', commits: 30, stars: 500, language: 'TypeScript' },
    ]);
  });

  it('copes with a year of repos that have no language at all', () => {
    const t = computeStats(rawUser(year('2026-12-05', { '2026-01-02': 1 }), { repos: [repo('octo/a', 3, null)] }), DEC5);
    expect(t.topLanguages).toEqual([]);
    expect(t.topRepos).toHaveLength(1);
  });

  it('never publishes private repos, even if the token can see them', () => {
    const t = computeStats(
      rawUser(year('2026-12-05', { '2026-01-02': 1 }), {
        repos: [repo('octo/secret', 900, 'Elixir', 0, '#6e4a7e', true), repo('octo/web', 10, 'TypeScript')],
      }),
      DEC5,
    );
    expect(t.topRepos.map((r) => r.nameWithOwner)).toEqual(['octo/web']);
    expect(t.topLanguages.map((l) => l.name)).toEqual(['TypeScript']);
    expect(t.topLanguages[0].share).toBe(1);
  });

  it('drops language colours that are not plain hex', () => {
    const t = computeStats(
      rawUser(year('2026-12-05', { '2026-01-02': 1 }), {
        repos: [repo('octo/a', 3, 'Odd', 0, 'red;background:url(x)'), repo('octo/b', 2, 'Short', 0, '#abc')],
      }),
      DEC5,
    );
    expect(t.topLanguages.map((l) => l.color)).toEqual([null, null]);
  });
});

describe('computeStats — totals, breakdown, calendar', () => {
  it("uses GitHub's calendar total (which includes private work) and reports the breakdown", () => {
    const s = computeStats(rawUser(year('2026-12-05', { '2026-01-05': 3 }), { restricted: 12, total: 15 }), DEC5);
    expect(s.totalContributions).toBe(15);
    expect(s.breakdown).toEqual({ commits: 10, pullRequests: 3, issues: 2, reviews: 4, private: 12 });
  });

  it('maps GitHub levels to 0–4 and returns days sorted inside the year', () => {
    const raw = rawUser(year('2026-12-05', { '2026-01-01': 4, '2026-01-02': 1 }));
    // GitHub sometimes pads the first week with days before Jan 1 — they must be dropped
    raw.contributionsCollection.contributionCalendar.weeks[0].contributionDays.unshift({
      date: '2025-12-31', contributionCount: 9, contributionLevel: 'FOURTH_QUARTILE', weekday: 3,
    });
    const s = computeStats(raw, DEC5);
    expect(s.days[0]).toEqual({ date: '2026-01-01', count: 4, level: 4 });
    expect(s.days[1]).toEqual({ date: '2026-01-02', count: 1, level: 1 });
    expect(s.days.at(-1)?.date).toBe('2026-12-05');
  });

  it('passes through the user and stamps when it was generated', () => {
    const s = computeStats(rawUser(year('2026-12-05')), DEC5);
    expect(s.user).toEqual({ login: 'octo', name: 'Octo Cat', avatarUrl: 'https://avatars.githubusercontent.com/u/1', createdAt: '2015-04-01T00:00:00Z' });
    expect(s.year).toBe(2026);
    expect(s.generatedAt).toBe('2026-12-05T15:30:00.000Z');
  });
});

describe('computeStats — the year boundary', () => {
  it('is still a partial year on Dec 31, until the day is over', () => {
    const s = computeStats(rawUser(year('2026-12-31')), new Date('2026-12-31T23:59:59.000Z'));
    expect(s.isPartialYear).toBe(true);
    expect(s.daysElapsed).toBe(365);
  });

  it('is the full year from midnight on Jan 1', () => {
    expect(computeStats(rawUser(year('2026-12-31')), new Date('2027-01-01T00:00:00Z')).isPartialYear).toBe(false);
  });

  it('clamps to the end of 2026 once 2027 begins', () => {
    const s = computeStats(rawUser(year('2026-12-31', { '2026-12-31': 2 })), new Date('2027-03-01T00:00:00Z'));
    expect(s.isPartialYear).toBe(false);
    expect(s.range.to).toBe('2026-12-31T23:59:59.000Z');
    expect(s.currentStreak).toEqual({ days: 1, start: '2026-12-31' });
  });
});
