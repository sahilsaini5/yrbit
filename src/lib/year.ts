export const YEAR = 2026;

const START = Date.UTC(YEAR, 0, 1);
const END = Date.UTC(YEAR, 11, 31, 23, 59, 59);

export interface YearRange {
  /** ISO timestamp for GitHub's `from` */
  from: string;
  /** ISO timestamp for GitHub's `to` — never past Dec 31, so the range stays ≤ 1 year */
  to: string;
  /** the last calendar day in range, YYYY-MM-DD (UTC) */
  today: string;
}

export function yearRange(now: Date): YearRange {
  const t = Math.min(Math.max(now.getTime(), START), END);
  const to = new Date(t).toISOString();
  return { from: new Date(START).toISOString(), to, today: to.slice(0, 10) };
}
