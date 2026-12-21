import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  budgetVsActual, cashPosition, cashProjection, computeSummary, mapCsvRows, monthlySeries, proratedBudget, sprintCost, varianceStatus,
} from '../src/lib/finance.js';
import { buildSeed } from '../src/lib/seed.js';

const base = () => ({
  settings: { cashOnHand: 10000, cashAsOf: '2026-06-30' },
  budgets: [
    { id: 'b1', month: '2026-07', project: 'Ember Coast', category: 'Marketing', kind: 'expense', amount: 3100 },
    { id: 'b2', month: '2026-08', project: 'Ember Coast', category: 'Marketing', kind: 'expense', amount: 3100 },
    { id: 'b3', month: '2026-09', project: 'Shared', category: 'Legal & Admin', kind: 'expense', amount: 3000 },
    { id: 'b4', month: '2026-10', project: 'Shared', category: 'Legal & Admin', kind: 'expense', amount: 3100 },
  ],
  transactions: [
    { id: 't0', date: '2026-06-30', type: 'expense', project: 'Shared', category: 'Hardware', amount: 999 }, // already in balance
    { id: 't1', date: '2026-07-10', type: 'expense', project: 'Ember Coast', category: 'Marketing', amount: 2000 },
    { id: 't2', date: '2026-08-05', type: 'expense', project: 'Ember Coast', category: 'Marketing', amount: 4000 },
    { id: 't3', date: '2026-08-20', type: 'income', project: 'Shared', category: 'Revenue', amount: 1000 },
    { id: 't4', date: '2026-09-15', type: 'expense', project: 'Shared', category: 'Legal & Admin', amount: 3000 },
    { id: 't5', date: '2026-10-03', type: 'expense', project: 'Shared', category: 'Legal & Admin', amount: 500 },
  ],
});

test('cash position counts only transactions after the as-of date', () => {
  // 10000 - 2000 - 4000 + 1000 - 3000 - 500
  assert.equal(cashPosition(base(), '2026-10-08'), 1500);
  assert.equal(cashPosition(base(), '2026-06-30'), 10000);
});

test('monthly series nets income against spend', () => {
  const m = monthlySeries(base(), { from: '2026-07', to: '2026-09', asOf: '2026-10-08' });
  assert.deepEqual(m.map((x) => x.netBurn), [2000, 3000, 3000]);
  assert.deepEqual(m.map((x) => x.variance), [-1100, 900, 0]);
});

test('runway = cash / trailing 3-month average net burn', () => {
  const s = computeSummary(base(), { asOf: '2026-10-08' });
  assert.equal(s.cashOnHand, 1500);
  assert.equal(s.avgNetBurn, 2666.67);
  assert.equal(s.avgGrossBurn, 3000);
  assert.equal(s.runwayMonths, 0.56);
  // MTD budget pro-rated: 3100 * 8/31 = 800
  assert.equal(s.mtd.budgetToDate, 800);
  assert.equal(s.mtd.spend, 500);
});

test('runway is null when income exceeds spend', () => {
  const d = base();
  d.transactions.push({ id: 'big', date: '2026-09-01', type: 'income', project: 'Shared', category: 'Revenue', amount: 50000 });
  assert.equal(computeSummary(d, { asOf: '2026-10-08' }).runwayMonths, null);
});

test('investment raises cash but does not reduce net burn', () => {
  const d = base();
  d.transactions.push({ id: 'inv', date: '2026-09-01', type: 'income', project: 'Shared', category: 'Investment', amount: 50000 });
  const s = computeSummary(d, { asOf: '2026-10-08' });
  assert.equal(s.cashOnHand, 51500);
  assert.equal(s.avgNetBurn, 2666.67); // unchanged
  assert.equal(s.runwayMonths, 19.31);
});

test('runway never goes negative when cash is overdrawn', () => {
  const d = base();
  d.settings.cashOnHand = 0;
  assert.equal(computeSummary(d, { asOf: '2026-10-08' }).runwayMonths, 0);
});

test('pro-rated budget splits a window across months by day', () => {
  // Jul 25–Aug 7: 7/31 of July (3100) + 7/31 of August (3100) = 700 + 700
  assert.equal(proratedBudget(base().budgets, '2026-07-25', '2026-08-07'), 1400);
  assert.equal(proratedBudget(base().budgets, '2026-07-01', '2026-07-31'), 3100);
  assert.equal(proratedBudget(base().budgets, '2026-07-25', '2026-08-07', 'Shared'), 0);
});

test('sprint cost: actual, budget and daily cumulative series', () => {
  const c = sprintCost(base(), { start: '2026-08-01', end: '2026-08-14', asOf: '2026-08-10' });
  assert.equal(c.budget, 1400); // 14/31 * 3100
  assert.equal(c.actual, 4000);
  assert.equal(c.status, 'critical');
  assert.equal(c.inProgress, true);
  assert.equal(c.plannedToDate, 1000); // 10 of 14 days
  assert.equal(c.daily.length, 14);
  assert.equal(c.daily[4].spend, 4000); // Aug 5
  assert.equal(c.daily[3].spend, 0);
  assert.equal(c.daily[13].spend, null); // after asOf → not yet known
  assert.equal(c.daily[13].plannedSpend, 1400);
  assert.equal(c.daily[4].budgetRemainingPct, 0); // clamps at 0, never negative
});

test('variance status thresholds', () => {
  assert.equal(varianceStatus(100, 80), 'good');
  assert.equal(varianceStatus(100, 95), 'near');
  assert.equal(varianceStatus(100, 105), 'over');
  assert.equal(varianceStatus(100, 111), 'critical');
  assert.equal(varianceStatus(0, 10), 'unbudgeted');
});

test('budget vs actual totals', () => {
  const { rows, totals } = budgetVsActual(base(), { from: '2026-07', to: '2026-09', groupBy: 'project', asOf: '2026-10-08' });
  assert.deepEqual(rows.map((r) => [r.key, r.budget, r.actual]), [['Ember Coast', 6200, 6000], ['Shared', 3000, 3000]]);
  assert.equal(totals.variance, -200);
});

test('cash projection falls back to trailing burn when a month has no budget', () => {
  const rows = cashProjection(base(), { asOf: '2026-10-08', months: 2 });
  assert.equal(rows[0].cash, 1500);
  assert.equal(rows[1].source, 'trailing average');
  assert.equal(rows[1].plannedSpend, 3000);
  assert.equal(rows[2].cash, 1500 - 6000);
});

test('CSV mapping: signed bank export', () => {
  const rows = mapCsvRows([
    { 'Posted Date': '2026-09-02', Payee: 'Unity', Amount: '-185.00', Memo: 'Pro seat' },
    { 'Posted Date': '2026-09-03', Payee: 'Stripe', Amount: '1,250.00', Memo: 'Payout' },
    { 'Posted Date': '', Payee: 'blank', Amount: '1' },
  ]);
  assert.equal(rows.length, 2);
  assert.deepEqual([rows[0].type, rows[0].amount, rows[0].vendor], ['expense', 185, 'Unity']);
  assert.deepEqual([rows[1].type, rows[1].amount], ['income', 1250]);
});

test('CSV mapping: unsigned expense report treats every row as spend', () => {
  const rows = mapCsvRows([{ Date: '2026-09-02', Vendor: 'Figma', Amount: '$45' }]);
  assert.equal(rows[0].type, 'expense');
  assert.equal(rows[0].amount, 45);
});

test('seed data is internally consistent', () => {
  const d = buildSeed('2026-10-08');
  assert.ok(d.demo);
  assert.ok(d.transactions.every((t) => t.date <= '2026-10-08'));
  assert.equal(d.sprints.length, 6);
  const current = d.sprints.find((s) => s.start <= '2026-10-08' && s.end >= '2026-10-08');
  assert.ok(current, 'one sprint is in progress today');
  const s = computeSummary(d, { asOf: '2026-10-08' });
  assert.ok(s.avgGrossBurn > 0 && Number.isFinite(s.cashOnHand));
});

test('sprint pace flags overspend mid-sprint even when under the full budget', () => {
  const d = base();
  // Aug sprint budget 1400; 600 spent by day 3 vs 300 planned to date
  d.transactions = d.transactions.filter((t) => t.id !== 't2');
  d.transactions.push({ id: 'p', date: '2026-08-02', type: 'expense', project: 'Ember Coast', category: 'Marketing', amount: 600 });
  const c = sprintCost(d, { start: '2026-08-01', end: '2026-08-14', asOf: '2026-08-03' });
  assert.equal(c.plannedToDate, 300);
  assert.equal(c.status, 'critical');
  assert.equal(c.finalStatus, 'good');
});

test('current month budget is pro-rated to date in budget vs actual', () => {
  const { totals } = budgetVsActual(base(), { from: '2026-10', to: '2026-10', asOf: '2026-10-08' });
  assert.equal(totals.budget, 800); // 3100 * 8/31
  assert.equal(totals.actual, 500);
  const full = budgetVsActual(base(), { from: '2026-10', to: '2026-10', asOf: '2026-10-08', prorate: false });
  assert.equal(full.totals.budget, 3100);
  const m = monthlySeries(base(), { from: '2026-10', to: '2026-10', asOf: '2026-10-08' });
  assert.equal(m[0].variance, -300);
});

// --- What-if runway ---
import { roleMonthlyCost, scenarioRunway } from '../src/lib/scenario.js';

test('what-if runway matches the plain runway when nothing changes', () => {
  assert.equal(scenarioRunway({ cash: 88585, netBurn: 5827 }), Math.round((88585 / 5827) * 100) / 100);
});
test('a new monthly cost shortens runway, and starting it later shortens it less', () => {
  const now = scenarioRunway({ cash: 60000, netBurn: 5000, extraMonthly: 5000 });
  const later = scenarioRunway({ cash: 60000, netBurn: 5000, extraMonthly: 5000, startIn: 3 });
  assert.equal(now, 6);
  assert.ok(later > now && later < 12);
});
test('a one-time inflow extends runway', () => {
  assert.equal(scenarioRunway({ cash: 10000, netBurn: 5000, oneOff: 10000, oneOffIn: 1 }), 4);
});
test('runway is null when income covers spend', () => {
  assert.equal(scenarioRunway({ cash: 10000, netBurn: -200 }), null);
});
test('a salaried role is costed at the midpoint; revenue share costs no cash', () => {
  assert.equal(roleMonthlyCost('$95K to $120K'), 8958);
  assert.equal(roleMonthlyCost('Revenue share, 2% to 3%'), 0);
});
