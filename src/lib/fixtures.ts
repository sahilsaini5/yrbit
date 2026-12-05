/*
 * Development-only sample years for checking the poster's edge cases (/_fixtures/<case>).
 * Builds a raw GitHub response from a seeded calendar and runs it through the real computeStats.
 */
import { computeStats } from './stats';
import type { ContributionLevel, RawRepoContribution, RawUser, YearStats } from './types';
import { YEAR, yearRange } from './year';

export const FIXTURE_CASES = ['sample', 'zero', 'few', 'huge', 'long', 'nolang', 'full'] as const;
export type FixtureCase = (typeof FIXTURE_CASES)[number];

export const isFixtureCase = (v: string): v is FixtureCase => (FIXTURE_CASES as readonly string[]).includes(v);

const DAY_MS = 86_400_000;
const JAN1 = Date.UTC(YEAR, 0, 1);

function rng(seed: string): () => number {
  let a = [...seed].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function calendar(kase: FixtureCase, lastIdx: number): number[] {
  const counts = new Array<number>(lastIdx + 1).fill(0);
  if (kase === 'zero') return counts;
  if (kase === 'few') {
    for (const [d, c] of [[38, 1], [39, 2], [131, 1], [250, 2]]) if (d <= lastIdx) counts[d] = c;
    return counts;
  }
  const r = rng(`yearbit|${kase}`);
  const base = 0.62;
  const mean = 5.5;
  const bursts = [[40, 72], [150, 175], [260, 300]];
  for (let i = 0; i <= lastIdx; i++) {
    const wd = (4 + i) % 7;
    let p = base * (wd === 0 || wd === 6 ? 0.42 : 1) * (0.82 + 0.28 * Math.sin((i / 365) * Math.PI * 2));
    let m = mean;
    if (bursts.some(([a, b]) => i >= a && i <= b)) {
      p = 0.995;
      m *= 1.8;
    }
    if (i >= 200 && i <= 210) p = 0.04; // a holiday
    if (i > lastIdx - 9) p = Math.max(p, 0.97);
    counts[i] = r() < p ? Math.max(1, Math.round(-Math.log(1 - r()) * m)) : 0;
    if (kase === 'huge' && counts[i]) counts[i] = Math.round(counts[i] * 9 + r() * 6);
  }
  return counts;
}

/** GitHub-style quartile levels over the active days. */
function levels(counts: number[]): ContributionLevel[] {
  const nz = counts.filter((c) => c > 0).sort((a, b) => a - b);
  const q = (f: number) => (nz.length ? nz[Math.floor(f * (nz.length - 1))] : 0);
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  return counts.map((c) =>
    !c ? 'NONE' : c <= q1 ? 'FIRST_QUARTILE' : c <= q2 ? 'SECOND_QUARTILE' : c <= q3 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE',
  );
}

const REPOS: [string, string, string][] = [
  ['ditherwave', 'TypeScript', '#3178c6'],
  ['yearbit', 'TypeScript', '#3178c6'],
  ['shader-sketches', 'GLSL', '#5686a5'],
  ['dotfiles', 'Shell', '#89e051'],
  ['ray-tracer', 'Rust', '#dea584'],
];

export function fixtureStats(kase: FixtureCase, now: Date = new Date()): YearStats {
  const at = kase === 'full' ? new Date(Date.UTC(YEAR + 1, 0, 1, 12)) : now;
  const { today } = yearRange(at);
  const lastIdx = Math.round((Date.parse(`${today}T00:00:00Z`) - JAN1) / DAY_MS);
  const counts = calendar(kase, lastIdx);
  const lv = levels(counts);
  const total = counts.reduce((a, c) => a + c, 0);
  const commits = Math.round(total * 0.7);
  const prs = Math.round(total * 0.1);
  const issues = Math.round(total * 0.04);
  const restricted = kase === 'zero' || kase === 'few' ? 0 : Math.round(total * 0.05);
  const reviews = Math.max(0, total - commits - prs - issues - restricted);

  const weights = [0.46, 0.24, 0.14, 0.1, 0.06];
  const repoList = kase === 'few' ? REPOS.slice(0, 1) : REPOS;
  const repos: RawRepoContribution[] = repoList.map(([name, language, color], k) => ({
    repository: {
      nameWithOwner: `sahilsaini5/${name}`,
      stargazerCount: 100 - k * 10,
      isPrivate: false,
      primaryLanguage: kase === 'nolang' ? null : { name: language, color },
    },
    contributions: { totalCount: Math.max(kase === 'zero' ? 0 : 1, Math.round(commits * (kase === 'few' ? 1 : weights[k]))) },
  }));

  const raw: RawUser = {
    login: 'sahilsaini5',
    name: kase === 'long' ? 'Maximiliana Konstantinopoulou-Vanderbergh' : 'Sahil Saini',
    avatarUrl: 'https://avatars.githubusercontent.com/u/275308824?v=4',
    createdAt: '2019-03-14T00:00:00Z',
    contributionsCollection: {
      totalCommitContributions: commits,
      totalPullRequestContributions: prs,
      totalIssueContributions: issues,
      totalPullRequestReviewContributions: reviews,
      restrictedContributionsCount: restricted,
      contributionCalendar: {
        totalContributions: total,
        weeks: [
          {
            contributionDays: counts.map((count, i) => ({
              date: new Date(JAN1 + i * DAY_MS).toISOString().slice(0, 10),
              contributionCount: count,
              contributionLevel: lv[i],
              weekday: (4 + i) % 7,
            })),
          },
        ],
      },
      commitContributionsByRepository: kase === 'zero' ? [] : repos,
    },
  };
  return computeStats(raw, at);
}
