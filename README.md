# Finance

**Live: [terry-resume.github.io/burnrate-finance](https://terry-resume.github.io/burnrate-finance/)**

Burn, runway and budget against actual spend for a small studio. Built by Terry Teng as a product management portfolio piece. All numbers are fictional.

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
- **One calculation module.** `src/lib/finance.js` serves both the screens and the other apps, so a number on screen and the same number pulled by another tool can't drift apart (16 unit tests).

## What's in it

| Page | What you get |
|---|---|
| **Overview** | Cash on hand, 3-month net burn, runway and the date cash hits $0, month-to-date vs budget, 9-month spend vs budget, cash history plus a 12-month projection, spend by project |
| **Budget vs actual** | Any period by category or project, variance in $ and %, status flags, 12-month variance trend, CSV export |
| **Transactions** | Add and re-tag income and expenses, search and filter, bank/card CSV import with automatic column matching (signed and unsigned exports) |
| **Budget** | Monthly grid (category × project), planned income, copy last month, repeat forward |
| **Sprints** | Each sprint's cost vs its pro-rated budget, pace to date, cumulative spend vs plan |
| **Settings** | Cash balance, backup and restore |

## What it shares

- Projects reads sprint cost from here for its burndown view
- Analytics charts the same transactions
- Projects and games are the ones in Projects

## How the apps share data

This is one of twelve apps for Lantern Row Games, a fictional studio. They are all published under one address, so they share storage in the visitor’s browser. `studio/` answers `fetch('/api/…')` calls from that storage and tells every open tab when something changes. There is no server and no sign-in. Each visitor has their own copy of the data, and “Reset sample data” in the app menu restores the original.

Every repository carries the same `studio/` folder, so a change to it needs copying to the other eleven.

The other apps: [Projects](https://terry-resume.github.io/PM-Tool/), [Calendar](https://terry-resume.github.io/Calendar-Scheduler/), [Documents](https://terry-resume.github.io/Document-Repo/), [People](https://terry-resume.github.io/HR-Tool/), [Assistant](https://terry-resume.github.io/Executive-Assistant/), [Job search](https://terry-resume.github.io/Job-Agent/), [Video](https://terry-resume.github.io/Video-Editor/), [Social](https://terry-resume.github.io/Social-Media-Dash/), [Analytics](https://terry-resume.github.io/prism-analytics/), [AI quality](https://terry-resume.github.io/PRD/), [Legal](https://terry-resume.github.io/Legal-Agent/).

## Run it

```bash
npm install
npm run dev
npm test
npm run build
```

Run on its own, an app works with its own copy of the sample data. Pushing to `main` publishes the site through GitHub Actions.
