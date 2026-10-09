import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ChartTooltip, Legend, Money, Seg, StatusPill, axisProps } from '../components/ui.jsx';
import { addMonths, budgetVsActual, fmtMoney, monthKey, monthLabel, monthlySeries, todayISO } from '../lib/finance.js';

const PERIODS = [
  { value: 'month', label: 'This month' },
  { value: 'last', label: 'Last month' },
  { value: 'quarter', label: 'Last 3 mo' },
  { value: 'ytd', label: 'Year to date' },
  { value: 'custom', label: 'Custom' },
];

function rangeFor(period, thisMonth, custom) {
  switch (period) {
    case 'last':
      return [addMonths(thisMonth, -1), addMonths(thisMonth, -1)];
    case 'quarter':
      return [addMonths(thisMonth, -3), addMonths(thisMonth, -1)];
    case 'ytd':
      return [`${thisMonth.slice(0, 4)}-01`, thisMonth];
    case 'custom':
      return [custom.from, custom.to];
    default:
      return [thisMonth, thisMonth];
  }
}

export default function BudgetVsActual({ data, project }) {
  const thisMonth = monthKey(todayISO());
  const [period, setPeriod] = useState('month');
  const [groupBy, setGroupBy] = useState('category');
  const [custom, setCustom] = useState({ from: addMonths(thisMonth, -2), to: thisMonth });
  const [from, to] = rangeFor(period, thisMonth, custom);

  const { rows, totals } = useMemo(() => budgetVsActual(data, { from, to, groupBy, project }), [data, from, to, groupBy, project]);
  const trend = useMemo(() => monthlySeries(data, { from: addMonths(thisMonth, -11), to: thisMonth, project }), [data, thisMonth, project]);
  const maxVal = Math.max(1, ...rows.map((r) => Math.max(r.budget, r.actual)));
  const partial = to >= thisMonth;

  const exportCsv = () => {
    const head = ['Group', 'Budget', 'Actual', 'Variance', 'Variance %', 'Status'];
    const lines = [head, ...rows.map((r) => [r.label, r.budget, r.actual, r.variance, r.variancePct ?? '', r.status])].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','));
    const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `budget-vs-actual_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <div className="toolbar" style={{ marginBottom: 16 }}>
        <Seg label="Period" value={period} options={PERIODS} onChange={setPeriod} />
        {period === 'custom' && (
          <>
            <input className="input" type="month" value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} aria-label="From month" />
            <span className="muted">to</span>
            <input className="input" type="month" value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} aria-label="To month" />
          </>
        )}
        <Seg label="Group by" value={groupBy} options={[{ value: 'category', label: 'By category' }, { value: 'project', label: 'By project' }]} onChange={setGroupBy} />
        <button className="btn" onClick={exportCsv} style={{ marginLeft: 'auto' }}>
          Export CSV
        </button>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <Card>
          <div className="kpi-label">{partial ? 'Budget to date' : 'Budget'}</div>
          <div className="kpi-value">
            <Money value={totals.budget} />
          </div>
          <div className="kpi-foot">
            {monthLabel(from)}
            {from !== to ? ` – ${monthLabel(to)}` : ''}
          </div>
        </Card>
        <Card>
          <div className="kpi-label">Actual</div>
          <div className="kpi-value">
            <Money value={totals.actual} />
          </div>
          <div className="kpi-foot">{partial ? 'Includes the current, partial month' : 'Complete months'}</div>
        </Card>
        <Card>
          <div className="kpi-label">Variance</div>
          <div className="kpi-value" style={{ color: totals.variance > 0 ? 'var(--critical-ink)' : 'var(--good-ink)' }}>
            <Money value={totals.variance} signed />
          </div>
          <div className="kpi-foot">{totals.variance > 0 ? 'over budget' : 'under budget'}</div>
        </Card>
        <Card>
          <div className="kpi-label">Status</div>
          <div style={{ margin: '10px 0 6px' }}>
            <StatusPill status={totals.status} />
          </div>
          <div className="kpi-foot">{totals.budget ? `${((totals.actual / totals.budget) * 100).toFixed(0)}% of budget used` : 'No budget set'}</div>
        </Card>
      </div>

      <Card title={groupBy === 'project' ? 'By project' : 'By category'} sub={partial ? `${monthLabel(thisMonth)} is in progress, so its budget is pro-rated to today.` : undefined}>
        {rows.length === 0 ? (
          <div className="empty">No budget or spend in this period.</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>{groupBy === 'project' ? 'Project' : 'Category'}</th>
                  <th className="num">Budget</th>
                  <th className="num">Actual</th>
                  <th className="num">Variance</th>
                  <th style={{ width: '22%' }}>Used</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const pct = r.budget ? r.actual / r.budget : 1;
                  const tone = r.status === 'critical' ? 'var(--critical)' : r.status === 'over' || r.status === 'unbudgeted' ? 'var(--serious)' : r.status === 'near' ? 'var(--warning)' : 'var(--series-1)';
                  return (
                    <tr key={r.key}>
                      <td style={{ fontWeight: 550 }}>{r.label}</td>
                      <td className="num">{fmtMoney(r.budget)}</td>
                      <td className="num">{fmtMoney(r.actual)}</td>
                      <td className="num" style={{ color: r.variance > 0 ? 'var(--critical-ink)' : 'var(--ink-2)' }}>
                        <Money value={r.variance} signed />
                        {r.variancePct != null && <span className="muted small"> ({r.variancePct > 0 ? '+' : ''}{r.variancePct.toFixed(0)}%)</span>}
                      </td>
                      <td>
                        <div className="vbar" title={`${(pct * 100).toFixed(0)}% of budget`}>
                          <span style={{ width: `${Math.min(100, (r.actual / maxVal) * 100)}%`, background: tone }} />
                          {r.budget > 0 && <i style={{ left: `${Math.min(99.5, (r.budget / maxVal) * 100)}%` }} />}
                        </div>
                      </td>
                      <td>
                        <StatusPill status={r.status} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr>
                  <td>Total</td>
                  <td className="num">{fmtMoney(totals.budget)}</td>
                  <td className="num">{fmtMoney(totals.actual)}</td>
                  <td className="num">
                    <Money value={totals.variance} signed />
                  </td>
                  <td colSpan={2} className="small muted">
                    Bar = actual · tick = budget
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <Card title="Monthly variance, last 12 months" sub="Actual minus budget — above zero is overspend. The current month compares against budget to date." style={{ marginTop: 16 }}>
        <div style={{ height: 220 }}>
          <ResponsiveContainer>
            <BarChart data={trend} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barCategoryGap="30%">
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis dataKey="label" {...axisProps} />
              <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => fmtMoney(v, { compact: true })} width={56} />
              <ReferenceLine y={0} stroke="var(--axis)" />
              <Tooltip cursor={{ fill: 'var(--surface-hover)' }} content={<ChartTooltip format={(v) => (v > 0 ? `+${fmtMoney(v)} over` : `${fmtMoney(-v)} under`)} />} />
              <Bar dataKey="variance" name="Variance" radius={4}>
                {trend.map((m) => (
                  <Cell key={m.month} fill={m.variance > 0 ? 'var(--series-8)' : 'var(--series-1)'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <Legend items={[{ label: 'Over budget', color: 'var(--series-8)' }, { label: 'Under budget', color: 'var(--series-1)' }]} />
      </Card>
    </>
  );
}
