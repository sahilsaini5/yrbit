import { describe, expect, it } from 'vitest';
import type { YearStats } from '@/lib/types';
import { cellPos, dayIndex, monthLabelColumn } from './calendar';
import { caption, socialCaption, summary } from './copy';
import { toPosterModel } from './model';

function stats(over: Partial<YearStats> = {}): YearStats {
  const days = Array.from({ length: 339 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    return { date, count: 0, level: 0 as const };
  });
  return {
    user: { login: 'octo', name: 'Octo Cat', avatarUrl: 'https://avatars.githubusercontent.com/u/1?v=4', createdAt: '2015-04-01T00:00:00Z' },
    year: 2026,
    range: { from: '2026-01-01T00:00:00.000Z', to: '2026-12-05T15:30:00.000Z' },
    isPartialYear: true,
    daysElapsed: 339,
    totalContributions: 0,
    activeDays: 0,
    longestStreak: null,
    currentStreak: { days: 0, start: null },
    busiestMonth: null,
    busiestWeekday: null,
    bestDay: null,
    topLanguages: [],
    topRepos: [],
    breakdown: { commits: 0, pullRequests: 0, issues: 0, reviews: 0, private: 0 },
    days,
    generatedAt: '2026-12-05T15:30:00.000Z',
    ...over,
  };
}

describe('calendar', () => {
  it('puts Jan 1 2026 (a Thursday) in the first column, row 4', () => {
    expect(cellPos(0)).toMatchObject({ col: 0, row: 4, half: 0 });
    expect(dayIndex('2026-01-01')).toBe(0);
    expect(dayIndex('2026-12-31')).toBe(364);
  });

  it('starts plate II at week column 26 and ends the year in column 52', () => {
    expect(cellPos(dayIndex('2026-06-27')).half).toBe(0);
    expect(cellPos(dayIndex('2026-06-28')).half).toBe(1); // a Sunday
    expect(cellPos(364).col).toBe(52);
  });

  it('labels each month at its first full week', () => {
    expect(monthLabelColumn(0)).toBe(1); // Jan 1 is mid-week, so JAN sits over the first full week
    expect(monthLabelColumn(2)).toBe(9); // Mar 1 2026 is a Sunday
  });
});

describe('toPosterModel', () => {
  it('maps a zero year to an empty plate', () => {
    const m = toPosterModel(stats());
    expect(m).toMatchObject({
      login: 'octo', name: 'Octo Cat', since: 2015, isPartial: true, tIdx: 338, elapsed: 339,
      total: 0, longest: null, best: null, busiestMonth: null, busiestWeekday: null, halves: [0, 0], asOf: '05 DEC',
    });
    expect(m.levels).toHaveLength(365);
    expect(m.levels.every((l) => l === 0)).toBe(true);
  });

  it('turns dates into day indexes and sums each plate', () => {
    const s = stats({
      totalContributions: 12,
      days: stats().days.map((d) =>
        d.date === '2026-03-03' ? { ...d, count: 5, level: 4 } : d.date === '2026-08-01' ? { ...d, count: 7, level: 3 } : d,
      ),
      longestStreak: { days: 4, start: '2026-03-01', end: '2026-03-04' },
      currentStreak: { days: 2, start: '2026-12-04' },
      bestDay: { date: '2026-08-01', contributions: 7 },
      busiestMonth: { month: 8, contributions: 7 },
      busiestWeekday: { weekday: 6, contributions: 7, share: 7 / 12 },
    });
    const m = toPosterModel(s);
    expect(m.levels[dayIndex('2026-03-03')]).toBe(4);
    expect(m.levels[dayIndex('2026-08-01')]).toBe(3);
    expect(m.halves).toEqual([5, 7]);
    expect(m.longest).toEqual({ len: 4, start: dayIndex('2026-03-01'), end: dayIndex('2026-03-04') });
    expect(m.current).toEqual({ len: 2, start: dayIndex('2026-12-04') });
    expect(m.best).toEqual({ i: dayIndex('2026-08-01'), count: 7 });
    expect(m.busiestMonth).toEqual({ m: 7, count: 7 });
    expect(m.busiestWeekday).toEqual({ wd: 6, share: 7 / 12 });
  });

  it('falls back to the login without a name and asks GitHub for a 420 px avatar', () => {
    const m = toPosterModel(stats({ user: { ...stats().user, name: null } }));
    expect(m.name).toBe('octo');
    expect(m.avatarSrc).toBe('https://avatars.githubusercontent.com/u/1?v=4&s=420');
    const bare = toPosterModel(stats({ user: { ...stats().user, avatarUrl: 'https://avatars.githubusercontent.com/u/1' } }));
    expect(bare.avatarSrc).toBe('https://avatars.githubusercontent.com/u/1?s=420');
  });

  it('rounds language shares and drops the owner from repo names', () => {
    const m = toPosterModel(
      stats({
        topLanguages: [
          { name: 'TypeScript', color: '#3178c6', commits: 2, share: 2 / 3 },
          { name: 'Go', color: null, commits: 1, share: 1 / 3 },
        ],
        topRepos: [
          { nameWithOwner: 'Octo/web', commits: 1200, stars: 3, language: 'TypeScript' },
          { nameWithOwner: 'vercel/next.js', commits: 4, stars: 9, language: 'JavaScript' },
        ],
        breakdown: { commits: 10, pullRequests: 3, issues: 2, reviews: 1, private: 9 },
      }),
    );
    expect(m.languages).toEqual([
      { name: 'TypeScript', color: '#3178c6', pct: 67 },
      { name: 'Go', color: null, pct: 33 },
    ]);
    expect(m.repos).toEqual([
      { name: 'web', count: 1200 },
      { name: 'vercel/next.js', count: 4 },
    ]);
    expect(m.breakdown).toEqual({ commits: 10, prs: 3, issues: 2, reviews: 1 });
    expect(m.restricted).toBe(9);
  });

  it('prints the whole year once it is complete', () => {
    const days = Array.from({ length: 365 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      count: 1,
      level: 1 as const,
    }));
    const m = toPosterModel(stats({ isPartialYear: false, daysElapsed: 365, days, totalContributions: 365 }));
    expect(m.tIdx).toBe(364);
    expect(m.isPartial).toBe(false);
    expect(m.levels.every((l) => l === 1)).toBe(true);
  });
});

describe('copy', () => {
  it('describes a quiet year kindly', () => {
    const m = toPosterModel(stats());
    expect(caption(m)).toMatch(/quiet year/i);
    expect(summary(m)).toBe('yearbit poster for @octo: 0 contributions in 2026 so far, 0 active days, no streak yet.');
  });

  it('writes a caption and a post from the highlights', () => {
    const m = toPosterModel(
      stats({
        totalContributions: 1234,
        activeDays: 200,
        longestStreak: { days: 21, start: '2026-03-01', end: '2026-03-21' },
        topLanguages: [{ name: 'Rust', color: '#dea584', commits: 1, share: 1 }],
      }),
    );
    expect(caption(m)).toBe('200 active days, a 21-day streak in March, mostly Rust.');
    expect(socialCaption(m)).toBe(
      'My 2026 on GitHub, printed: 1,234 contributions, a 21-day streak, and a lot of Rust. Made with yearbit → github.com/sahilsaini5/yearbit',
    );
  });
});
