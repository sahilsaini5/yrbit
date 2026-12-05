import type { ContributionLevel, DayCount, Level, RawUser, YearStats } from './types';
import { YEAR, yearRange } from './year';

const DAY_MS = 86_400_000;

const LEVEL: Record<ContributionLevel, Level> = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

/** Linguist colours are "#rrggbb"; anything else is dropped rather than drawn. */
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const safeColor = (color: string | null): string | null => (color && HEX_COLOR.test(color) ? color : null);

const dayNumber = (date: string): number => Date.parse(`${date}T00:00:00Z`) / DAY_MS;
const shiftDay = (date: string, delta: number): string =>
  new Date((dayNumber(date) + delta) * DAY_MS).toISOString().slice(0, 10);

/** Index of the largest value; ties go to the earliest index. */
const argmax = (values: readonly number[]): number =>
  values.reduce((best, v, i) => (v > values[best] ? i : best), 0);

/** Turns GitHub's raw contribution data into the numbers the poster prints. */
export function computeStats(raw: RawUser, now: Date): YearStats {
  const range = yearRange(now);
  const c = raw.contributionsCollection;
  const yearStart = `${YEAR}-01-01`;

  // Calendar: flatten weeks, keep only days inside the year and range, oldest first.
  const days: DayCount[] = c.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .filter((d) => d.date >= yearStart && d.date <= range.today)
    .map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const daySum = days.reduce((sum, d) => sum + d.count, 0);
  const active = days.filter((d) => d.count > 0);

  // Longest streak: consecutive calendar dates with ≥1 contribution; a missing date breaks it.
  let longestStreak: YearStats['longestStreak'] = null;
  let runStart = '';
  let runLength = 0;
  let previous = '';
  for (const d of days) {
    if (d.count > 0) {
      const continues = runLength > 0 && dayNumber(d.date) - dayNumber(previous) === 1;
      runStart = continues ? runStart : d.date;
      runLength = continues ? runLength + 1 : 1;
      if (!longestStreak || runLength > longestStreak.days) {
        longestStreak = { days: runLength, start: runStart, end: d.date };
      }
    } else {
      runLength = 0;
    }
    previous = d.date;
  }

  // Current streak: count back from today; an empty today doesn't break it yet.
  const countOn = new Map(days.map((d) => [d.date, d.count]));
  let cursor = (countOn.get(range.today) ?? 0) > 0 ? range.today : shiftDay(range.today, -1);
  let currentDays = 0;
  while ((countOn.get(cursor) ?? 0) > 0) {
    currentDays += 1;
    cursor = shiftDay(cursor, -1);
  }
  const currentStreak = { days: currentDays, start: currentDays ? shiftDay(cursor, 1) : null };

  // Busiest month and weekday (UTC dates, as GitHub reports them).
  const byMonth = new Array<number>(12).fill(0);
  const byWeekday = new Array<number>(7).fill(0);
  for (const d of days) {
    const date = new Date(`${d.date}T00:00:00Z`);
    byMonth[date.getUTCMonth()] += d.count;
    byWeekday[date.getUTCDay()] += d.count;
  }
  const m = argmax(byMonth);
  const w = argmax(byWeekday);

  // Best day: most contributions, earliest on ties.
  const best = active.reduce<DayCount | null>((top, d) => (!top || d.count > top.count ? d : top), null);

  // Repos the poster may name: public only, so a token with wider scopes can never leak a private repo.
  const repos = c.commitContributionsByRepository.filter((r) => !r.repository.isPrivate && r.contributions.totalCount > 0);

  // Languages, weighted by commit contributions to each repo's primary language.
  const languages = new Map<string, { name: string; color: string | null; commits: number }>();
  for (const r of repos) {
    const lang = r.repository.primaryLanguage;
    if (!lang) continue;
    const entry = languages.get(lang.name) ?? { name: lang.name, color: safeColor(lang.color), commits: 0 };
    languages.set(lang.name, { ...entry, commits: entry.commits + r.contributions.totalCount });
  }
  const languagedCommits = [...languages.values()].reduce((sum, l) => sum + l.commits, 0);
  const topLanguages = [...languages.values()]
    .sort((a, b) => b.commits - a.commits || a.name.localeCompare(b.name))
    .slice(0, 3)
    .map((l) => ({ ...l, share: l.commits / languagedCommits }));

  const topRepos = repos
    .map((r) => ({
      nameWithOwner: r.repository.nameWithOwner,
      commits: r.contributions.totalCount,
      stars: r.repository.stargazerCount,
      language: r.repository.primaryLanguage?.name ?? null,
    }))
    .sort((a, b) => b.commits - a.commits || b.stars - a.stars || a.nameWithOwner.localeCompare(b.nameWithOwner))
    .slice(0, 3);

  return {
    user: { login: raw.login, name: raw.name, avatarUrl: raw.avatarUrl, createdAt: raw.createdAt },
    year: YEAR,
    range: { from: range.from, to: range.to },
    isPartialYear: now.getTime() < Date.UTC(YEAR + 1, 0, 1),
    daysElapsed: dayNumber(range.today) - dayNumber(yearStart) + 1,
    totalContributions: c.contributionCalendar.totalContributions,
    activeDays: active.length,
    longestStreak,
    currentStreak,
    busiestMonth: daySum ? { month: m + 1, contributions: byMonth[m] } : null,
    busiestWeekday: daySum ? { weekday: w, contributions: byWeekday[w], share: byWeekday[w] / daySum } : null,
    bestDay: best ? { date: best.date, contributions: best.count } : null,
    topLanguages,
    topRepos,
    breakdown: {
      commits: c.totalCommitContributions,
      pullRequests: c.totalPullRequestContributions,
      issues: c.totalIssueContributions,
      reviews: c.totalPullRequestReviewContributions,
      private: c.restrictedContributionsCount,
    },
    days,
    generatedAt: now.toISOString(),
  };
}
