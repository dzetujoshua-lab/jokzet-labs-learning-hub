# Performance baseline (roadmap phase 1a)

Date: 2026-12-09. Build: master `1e8ce94` (production build run locally with `next start`). **Read-only measurement; no application code changed.**

## Honest limits
- Measured **locally** on the development machine, not on the production host. Absolute numbers are indicative; the shared cPanel server will be slower on the first request after a release.
- **Lighthouse could not be run** in this environment (every run failed with `NO_NAVSTART` in headless Chrome), so there is no Lighthouse score. The numbers below come from the browser's own Performance API.
- Only **public pages** were measured. Signed-in learner and admin pages need a session and a seeded account; they are the next measurement.
- One sample per page, no throttling. Treat as a first reading, not a benchmark.

## Measured: public welcome page (`/welcome`)
| Metric | Value | Target in the sprint brief | Reading |
|---|---:|---:|---|
| Time to first byte | 52 ms | n/a | fast (local) |
| DOM content loaded | 896 ms | n/a | ok |
| Page load | 1243 ms | n/a | ok |
| Largest contentful paint | 1524 ms | under 2500 ms | within target locally |
| Cumulative layout shift | 0 | under 0.1 | within target |
| JavaScript downloaded | 179 KB (13 files) | n/a | moderate for a mostly static page |
| Total transferred | 369 KB | n/a | ok |

## Findings from the build and code (not timing)
1. **Charts ship as one large chunk.** The biggest JavaScript chunk is about 384 KB uncompressed and is the charting library (`recharts`). It is imported statically in three places: `src/components/admin/admin-charts.tsx`, `analytics/analytics-charts.tsx` and `businessos/overview-charts.tsx`.
2. **No code splitting anywhere.** There are zero `next/dynamic` or `lazy` uses in `src/`, so a page that has a chart loads the whole chart library before it is interactive. Lazy loading charts below the first screen is the single clearest saving.
3. **The validation library (`zod`, about 123 KB chunk) is sent to the browser**, meaning some client components import schemas. Worth checking which, because schemas used only on the server should not ship.
4. **The admin overview runs about 22 database calls per request** (`src/lib/admin/overview.ts`), in one `Promise.all`, uncached. One slow query slows the whole page and one failure fails it.
5. The animated background and per-page transition are CSS-only and cheap; no cost found there at this level.

## Not yet measured (next step)
Signed-in pages (learner home, missions, admin overview, curriculum, learners), the number and duration of queries per page, and the same pages on the production host. That needs a seeded test account in a local run, or one real account on production with your approval.

## Recommended fixes, in order of expected value
1. Load charts lazily (below the fold, after first paint) and give each admin widget its own loading state and error boundary.
2. Confirm and remove server-only schemas from client bundles.
3. Reduce the admin overview queries: combine counts in one query where possible, and cache the non-personal totals for a short time (no per-user data in the cache).
4. Re-measure with the same method and record before and after.
