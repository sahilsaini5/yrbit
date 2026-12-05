/* ------------------------------------------------------------------ *
 * Raw shapes returned by GitHub's GraphQL API (only the fields we ask for)
 * ------------------------------------------------------------------ */

export type ContributionLevel =
  | 'NONE'
  | 'FIRST_QUARTILE'
  | 'SECOND_QUARTILE'
  | 'THIRD_QUARTILE'
  | 'FOURTH_QUARTILE';

export interface RawContributionDay {
  date: string; // YYYY-MM-DD
  contributionCount: number;
  contributionLevel: ContributionLevel;
  weekday: number; // 0 = Sunday
}

export interface RawRepoContribution {
  repository: {
    nameWithOwner: string;
    stargazerCount: number;
    isPrivate: boolean;
    primaryLanguage: { name: string; color: string | null } | null;
  };
  contributions: { totalCount: number };
}

export interface RawUser {
  login: string;
  name: string | null;
  avatarUrl: string;
  createdAt: string;
  contributionsCollection: {
    totalCommitContributions: number;
    totalPullRequestContributions: number;
    totalIssueContributions: number;
    totalPullRequestReviewContributions: number;
    restrictedContributionsCount: number;
    contributionCalendar: {
      totalContributions: number;
      weeks: { contributionDays: RawContributionDay[] }[];
    };
    commitContributionsByRepository: RawRepoContribution[];
  };
}

/* ------------------------------------------------------------------ *
 * Clean JSON served by GET /api/year/[username] and used by the poster
 * ------------------------------------------------------------------ */

export type Level = 0 | 1 | 2 | 3 | 4;

export interface DayCount {
  date: string; // YYYY-MM-DD
  count: number;
  level: Level; // GitHub's own quartile for that day
}

export interface YearStats {
  user: { login: string; name: string | null; avatarUrl: string; createdAt: string };
  year: number;
  range: { from: string; to: string };
  /** true until Dec 31 (UTC) → poster says "2026 · so far" */
  isPartialYear: boolean;
  /** days from Jan 1 to the last day in range, inclusive */
  daysElapsed: number;
  totalContributions: number;
  activeDays: number;
  longestStreak: { days: number; start: string; end: string } | null;
  /** an empty today doesn't break the streak; it counts back from yesterday */
  currentStreak: { days: number; start: string | null };
  busiestMonth: { month: number; contributions: number } | null; // month: 1–12
  busiestWeekday: { weekday: number; contributions: number; share: number } | null; // 0 = Sunday
  bestDay: { date: string; contributions: number } | null;
  topLanguages: { name: string; color: string | null; commits: number; share: number }[];
  topRepos: { nameWithOwner: string; commits: number; stars: number; language: string | null }[];
  breakdown: { commits: number; pullRequests: number; issues: number; reviews: number; private: number };
  days: DayCount[];
  generatedAt: string;
}
