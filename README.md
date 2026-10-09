# Burnrate — burn, runway and budget-vs-actual for early-stage teams

Burnrate answers the three money questions a small company's founder or
ops lead asks every week:

- How long does our cash last?
- Where are we over plan?
- What did this sprint cost?

It's the cost source for [Throughline PM-Tool](https://github.com/terryjteng/PM-Tool), so a team
sees work burned and money burned side by side.

Built by Terry Teng as a product-management portfolio piece. React + Vite on
Vercel; the demo uses a fictional startup, **Acme Labs**, with four projects.

## The problem

Early teams track spend in a spreadsheet that answers last month's question.
Runway gets computed in a hurry before an investor meeting, often wrongly:

- **Funding counted as income** makes burn look lower and runway longer.
- **Partial months compared to full budgets** make the current month look under plan until the last week.
- **Sprint cost is invisible.** PM tools know story points, not dollars.

## Key product decisions

- **Investment never reduces burn.** A funding round raises cash on hand, but net burn counts only operating income (revenue, grants). Otherwise every raise would make runway look longer than the operating pace supports, and that's the number people make hiring decisions on.
- **The current month is always pro-rated.** On the 8th of a 31-day month, a $9,310 budget compares as $2,403 to date. Every budget comparison in the app uses the same rule, so the month-to-date tile and the "needs attention" list can't disagree.
- **Sprint status is pace, not total.** Mid-sprint, spend compares with the plan *to date*. $738 of a $1,734 sprint sounds fine until you see it's day 4 of 14.
- **Runway is company-wide even when filtered.** Cash isn't split by project, so filtering to one project still reports the company runway rather than inventing a per-project balance.
- **One calculation module.** `src/lib/finance.js` serves both the UI and the API, so a number on screen and the same number pulled by another tool can't drift apart (16 unit tests).
- **Demo mode is safe to share.** With `WRITE_API_KEY` set, visitors can change anything, but their edits stay in their own browser and the hosted demo data stays clean.

## What's in it

| Page | What you get |
|---|---|
| **Overview** | Cash on hand, 3-month net burn, runway and the date cash hits $0, month-to-date vs budget, 9-month spend vs budget, cash history plus a 12-month projection, spend by project |
| **Budget vs actual** | Any period by category or project, variance in $ and %, status flags, 12-month variance trend, CSV export |
| **Transactions** | Add and re-tag income and expenses, search and filter, bank/card CSV import with automatic column matching (signed and unsigned exports) |
| **Budget** | Monthly grid (category × project), planned income, copy last month, repeat forward |
| **Sprints** | Each sprint's cost vs its pro-rated budget, pace to date, cumulative spend vs plan |
| **Settings** | Cash balance, sync, JSON backup/restore, demo data on/off |

## Run it

```bash
npm install
npm run dev     # http://localhost:5174 — app + API, demo data
npm test
```

## Deploy (Vercel)

1. Import the repo (Vite; `vercel.json` included).
2. **Upstash for Redis** (Vercel → Storage → Marketplace). Without it the API runs on in-memory demo storage.
3. `WRITE_API_KEY`: required for writes. Enter it in Settings → Sync to edit the hosted data yourself.
4. `ALLOWED_ORIGINS`: the Prism and burn-down URLs, so their browsers can read the API.
   The PM tool's deployed origin must be included here before its browser can load sprint costs.

## Connect the PM tool

In Throughline, open **Settings → Sprint cost feed** for a project, enter this app's deployed site origin, and optionally enter the matching Finance project name. The PM tool then reads the sprint's cumulative planned and actual spend from the read-only `sprint-cost` endpoint. It does not need a Finance write key.

## API

| Endpoint | Returns |
|---|---|
| `GET /api/finance?view=summary[&project=…]` | cash, burn, runway, MTD, YTD, spend by project |
| `GET /api/finance?view=projection&months=12` | monthly cash projection |
| `GET /api/finance?view=budget-vs-actual&from=YYYY-MM&to=YYYY-MM&groupBy=category\|project\|month` | variance rows and totals |
| `GET /api/finance?view=sprint-cost&start=…&end=…[&project=…]` | budget, actual, pace, daily series (used by the burn-down) |
| `GET /api/finance?view=dataset&name=transactions\|monthly\|budget-vs-actual\|budgets` | flat rows (used by Prism) |
| `GET /api/data`, `PUT /api/data` | full dataset (writes need `x-api-key`) |
| `POST /api/data` | append transactions; upsert budgets and sprint windows |

## What I'd do next

- Bank feeds (Plaid) instead of CSV import, the biggest source of stale numbers.
- Scenario planning: "what if we hire two engineers in March?" as a second projection line.
- Alerts when projected runway drops below a threshold.
