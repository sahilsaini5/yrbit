/* YearStats (the API's JSON) → exactly what the poster draws. Pure, so it is unit-tested. */
import type { Level, YearStats } from '@/lib/types';
import { cellPos, DAYS_IN_YEAR, dayIndex, fmtDay } from './calendar';

export interface PosterModel {
  login: string;
  name: string;
  since: number;
  avatarSrc: string;
  isPartial: boolean;
  /** Day index of the last printed day (0 = Jan 1); later days print as "not yet" marks. */
  tIdx: number;
  elapsed: number;
  /** "05 DEC": the date the numbers run to (UTC). */
  asOf: string;
  total: number;
  activeDays: number;
  /** GitHub's level (0–4) for each of the 365 days. */
  levels: Level[];
  /** Contributions printed on plate I. and plate II. */
  halves: [number, number];
  longest: { len: number; start: number; end: number } | null;
  current: { len: number; start: number | null };
  best: { i: number; count: number } | null;
  busiestMonth: { m: number; count: number } | null; // 0–11
  busiestWeekday: { wd: number; share: number } | null; // 0 = Sunday
  breakdown: { commits: number; prs: number; issues: number; reviews: number };
  restricted: number;
  languages: { name: string; color: string | null; pct: number }[];
  repos: { name: string; count: number }[];
}

/** GitHub serves any avatar size: ask for 420 px so the 104 px avatar stays sharp at 2×. */
function avatarAt420(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}s=420`;
}

export function toPosterModel(s: YearStats): PosterModel {
  const levels = new Array<Level>(DAYS_IN_YEAR).fill(0);
  const halves: [number, number] = [0, 0];
  for (const d of s.days) {
    const i = dayIndex(d.date);
    if (i < 0 || i >= DAYS_IN_YEAR) continue;
    levels[i] = d.count > 0 ? d.level : 0;
    halves[cellPos(i).half] += d.count;
  }

  const login = s.user.login;
  const ownerPrefix = `${login.toLowerCase()}/`;
  const tIdx = Math.min(DAYS_IN_YEAR, Math.max(1, s.daysElapsed)) - 1;

  return {
    login,
    name: s.user.name?.trim() || login,
    since: new Date(s.user.createdAt).getUTCFullYear(),
    avatarSrc: avatarAt420(s.user.avatarUrl),
    isPartial: s.isPartialYear,
    tIdx,
    elapsed: tIdx + 1,
    asOf: fmtDay(dayIndex(s.range.to.slice(0, 10))),
    total: s.totalContributions,
    activeDays: s.activeDays,
    levels,
    halves,
    longest: s.longestStreak
      ? { len: s.longestStreak.days, start: dayIndex(s.longestStreak.start), end: dayIndex(s.longestStreak.end) }
      : null,
    current: { len: s.currentStreak.days, start: s.currentStreak.start ? dayIndex(s.currentStreak.start) : null },
    best: s.bestDay ? { i: dayIndex(s.bestDay.date), count: s.bestDay.contributions } : null,
    busiestMonth: s.busiestMonth ? { m: s.busiestMonth.month - 1, count: s.busiestMonth.contributions } : null,
    busiestWeekday: s.busiestWeekday ? { wd: s.busiestWeekday.weekday, share: s.busiestWeekday.share } : null,
    breakdown: {
      commits: s.breakdown.commits,
      prs: s.breakdown.pullRequests,
      issues: s.breakdown.issues,
      reviews: s.breakdown.reviews,
    },
    restricted: s.breakdown.private,
    languages: s.topLanguages.map((l) => ({ name: l.name, color: l.color, pct: Math.round(l.share * 100) })),
    repos: s.topRepos.map((r) => ({
      name: r.nameWithOwner.toLowerCase().startsWith(ownerPrefix) ? r.nameWithOwner.slice(ownerPrefix.length) : r.nameWithOwner,
      count: r.commits,
    })),
  };
}
