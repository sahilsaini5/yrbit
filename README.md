<p align="center">
  <img src="docs/poster.png" alt="A yearbit poster: a dithered, green-on-black annual report of one person's 2026 on GitHub" width="540">
</p>

<h1 align="center">yearbit</h1>

<p align="center"><b>Your 2026 on GitHub, printed.</b></p>

<p align="center">
  Type a username, get a dithered 1080 × 1350 poster of your year in code, download the PNG.<br>
  <a href="https://yearbit.vercel.app"><b>yearbit.vercel.app</b></a>
</p>

---

## What you get

A poster laid out like a printed annual report, sized for the LinkedIn and Instagram feed:

- **Your contribution grid as a print plate.** 53 weeks of activity, inked through a 15° halftone screen.
- **The numbers that matter.** Total contributions, longest and current streak, active days, best day, busiest month and weekday, top 3 languages and repos, and a commits / pull requests / issues / reviews breakdown.
- **A shareable link.** `yearbit.vercel.app/<username>` renders anyone's poster directly.

No sign-in, no accounts, nothing stored. Only public contributions are read (private ones appear as a count, if the user has chosen to show them on their profile).

## How it works

1. **One GitHub GraphQL call, server-side.** `GET /api/year/<username>` (and the `/<username>` page) ask GitHub for the user's 2026 contribution calendar, totals and the repos they committed to. The token never leaves the server.
2. **Stats are computed in plain TypeScript** ([`src/lib/stats.ts`](src/lib/stats.ts)): streaks, busiest month and weekday, best day, languages weighted by commits to each repo's primary language. Unit-tested with Vitest.
3. **Cached hard.** Results are cached per user and per UTC day for 6 hours (`'use cache'`), and API responses carry `Cache-Control: public, s-maxage=21600, stale-while-revalidate=86400`, so a viral link is served by the CDN, not by GitHub's rate limit. A circuit breaker stops calling GitHub while it is rate limiting us.
4. **Printed in the browser with [ditherwave](https://www.npmjs.com/package/ditherwave).** The poster is drawn onto one 1080 × 1350 canvas: three ditherwave passes (paper grain, ink, the halftone grid) are rendered with WebGL2, read back right after `render()`, and composited with the type. Fonts are loaded before drawing. Without WebGL2, a CPU version of the same dithering runs instead.
5. **The PNG is that canvas.** The page shows the same canvas it exports, so the download matches the screen pixel for pixel.

### The API

```
GET /api/year/:username
```

| Status | Meaning |
| --- | --- |
| `200` | The year's stats (shape below) |
| `400` | Not a valid GitHub username (checked before calling GitHub) |
| `404` | No such user (organizations have no contribution graph) |
| `429` | GitHub is rate limiting; retry in a minute |
| `503` | GitHub couldn't be reached; retry in a minute |

<details>
<summary>Example response (trimmed)</summary>

```json
{
  "user": { "login": "sahilsaini5", "name": "Sahil Saini", "avatarUrl": "https://avatars.githubusercontent.com/u/275308824?v=4", "createdAt": "2026-04-11T14:21:56Z" },
  "year": 2026,
  "range": { "from": "2026-01-01T00:00:00.000Z", "to": "2026-12-05T20:08:22.394Z" },
  "isPartialYear": true,
  "daysElapsed": 339,
  "totalContributions": 57,
  "activeDays": 20,
  "longestStreak": { "days": 2, "start": "2026-06-02", "end": "2026-06-03" },
  "currentStreak": { "days": 1, "start": "2026-12-04" },
  "busiestMonth": { "month": 11, "contributions": 25 },
  "busiestWeekday": { "weekday": 2, "contributions": 14, "share": 0.2456 },
  "bestDay": { "date": "2026-04-26", "contributions": 8 },
  "topLanguages": [{ "name": "TypeScript", "color": "#3178c6", "commits": 7, "share": 1 }],
  "topRepos": [{ "nameWithOwner": "sahilsaini5/ditherwave", "commits": 7, "stars": 90, "language": "TypeScript" }],
  "breakdown": { "commits": 7, "pullRequests": 5, "issues": 2, "reviews": 0, "private": 37 },
  "days": [{ "date": "2026-12-05", "count": 0, "level": 0 }],
  "generatedAt": "2026-12-05T20:08:22.394Z"
}
```

`month` is 1–12, `weekday` is 0–6 (Sunday first), `level` is GitHub's own 0–4 quartile for that day.

</details>

## Run it locally

You need Node 20+ and a GitHub token.

1. **Create a token with no scopes.** At [github.com/settings/tokens](https://github.com/settings/tokens), create either a classic token with no boxes ticked, or a fine-grained token with "Public repositories (read-only)". It only ever reads public data, so never give it more.
2. **Install and configure:**
   ```bash
   git clone https://github.com/sahilsaini5/yearbit.git
   cd yearbit
   npm install
   cp .env.example .env.local   # then paste your token after GITHUB_TOKEN=
   ```
3. **Run:**
   ```bash
   npm run dev     # http://localhost:3000
   npm test        # unit tests
   npm run build   # production build
   ```

In development, `/_fixtures/<case>` renders the poster with sample data for checking edge cases: `zero`, `few`, `huge`, `long`, `nolang`, `full`, plus the `press`, `rate_limited` and `unavailable` screens.

## Deploy

On [Vercel](https://vercel.com/new): import the repository, add `GITHUB_TOKEN` under Settings → Environment Variables (Production and Preview), and deploy. Nothing else is needed: no database, no other services.

## Built with

- [Next.js](https://nextjs.org) 16 (App Router, Cache Components) and TypeScript
- [ditherwave](https://www.npmjs.com/package/ditherwave) for every dithered pixel: the poster, the hero waves, the loading press
- [Tailwind CSS](https://tailwindcss.com)
- [Kode Mono](https://fonts.google.com/specimen/Kode+Mono) and [Martian Mono](https://fonts.google.com/specimen/Martian+Mono) (SIL Open Font License)
- GitHub's [GraphQL API](https://docs.github.com/en/graphql)

## License

[MIT](LICENSE) © 2026 Sahil Saini
