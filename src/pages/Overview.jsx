import { useMemo } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart, BarChart, Cell } from 'recharts';
import WhatIf from '../components/WhatIf.jsx';
import { Card, ChartTooltip, Kpi, Legend, Money, StatusPill, axisProps } from '../components/ui.jsx';
import {
  addMonths, budgetVsActual, cashPosition, cashProjection, computeSummary, daysInMonth, fmtMoney, monthKey, monthLabel, monthlySeries, todayISO, varianceStatus,
} from '../lib/finance.js';

const compact = (v) => fmtMoney(v, { compact: true });

export default function Overview({ data, project }) {
  const asOf = todayISO();
  const s = useMemo(() => computeSummary(data, { asOf, project }), [data, project, asOf]);
  const thisMonth = monthKey(asOf);

  const monthly = useMemo(() => monthlySeries(data, { from: addMonths(thisMonth, -8), to: thisMonth, project }), [data, project, thisMonth]);

  const cashSeries = useMemo(() => {
    const history = [];
    for (let i = -6; i < 0; i++) {
      const m = addMonths(thisMonth, i);
      const end = `${m}-${String(daysInMonth(m)).padStart(2, '0')}`;
      history.push({ label: monthLabel(m), actual: cashPosition(data, end) });
    }
    const proj = cashProjection(data, { asOf, months: 12 });
    return [
      ...history,
      ...proj.map((p, i) => ({ label: p.label, actual: i === 0 ? p.cash : null, projected: p.cash, source: p.source })),
    ];
  }, [data, asOf, thisMonth]);

  const hotspots = useMemo(() => budgetVsActual(data, { from: thisMonth, to: thisMonth, groupBy: 'category', project }).rows.filter((r) => ['over', 'critical', 'unbudgeted', 'near'].includes(r.status)), [data, thisMonth, project]);

  const mtdStatus = varianceStatus(s.mtd.budgetToDate, s.mtd.spend);
  const runwayTone = s.runwayMonths == null ? 'good' : s.runwayMonths < 3 ? 'critical' : s.runwayMonths < 6 ? 'serious' : undefined;
  const firstNegative = cashSeries.find((r) => r.projected != null && r.projected < 0);

  return (
    <>
      <div className="grid grid-4">
        <Kpi label="Cash on hand" value={<Money value={s.cashOnHand} />} foot={<>as of today · from balance on {data.settings?.cashAsOf || '—'}</>} />
        <Kpi
          label={`Avg monthly net burn (${s.trailingMonths} mo)`}
          value={<Money value={s.avgNetBurn} />}
          foot={<>Gross spend {fmtMoney(s.avgGrossBurn)}/mo{project && project !== 'All' ? ` · ${project}` : ''}</>}
        />
        <Kpi
          label="Runway"
          tone={runwayTone}
          value={s.runwayMonths == null ? 'Cash-flow +' : `${s.runwayMonths.toFixed(1)} mo`}
          foot={s.zeroCashDate ? <>$0 around {new Date(s.zeroCashDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })} at current burn, before planned income · company-wide</> : 'Income covers spend at current pace'}
        />
        <Kpi
          label={`${monthLabel(s.mtd.month)} spend to date`}
          value={<Money value={s.mtd.spend} />}
          foot={
            <>
              <StatusPill status={mtdStatus} /> vs {fmtMoney(s.mtd.budgetToDate)} budgeted to date
            </>
          }
        />
      </div>

      <WhatIf data={data} />

      <div className="grid grid-3" style={{ marginTop: 16 }}>
        <Card className="span-2" title="Monthly spend vs budget" sub={`Last 9 months${project && project !== 'All' ? ` · ${project}` : ' · all projects'} · current month is partial`}>
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <ComposedChart data={monthly} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barCategoryGap="28%">
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="label" {...axisProps} />
                <YAxis {...axisProps} axisLine={false} tickFormatter={compact} width={56} />
                <Tooltip cursor={{ fill: 'var(--surface-hover)' }} content={<ChartTooltip />} />
                <Bar dataKey="expenses" name="Actual spend" fill="var(--series-1)" radius={[4, 4, 0, 0]} />
                <Line dataKey="budget" name="Budget" type="stepAfter" stroke="var(--ink-2)" strokeWidth={2} dot={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <Legend items={[{ label: 'Actual spend', color: 'var(--series-1)' }, { label: 'Budget', color: 'var(--ink-2)', line: true }]} />
        </Card>

        <Card title="Needs attention" sub={`${monthLabel(thisMonth)} categories at or over budget`}>
          {hotspots.length === 0 ? (
            <div className="empty">Every category is on track this month.</div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {hotspots.map((h) => (
                <div key={h.key} className="spread">
                  <div>
                    <div style={{ fontWeight: 600 }}>{h.key}</div>
                    <div className="small muted">
                      {fmtMoney(h.actual)} of {fmtMoney(h.budget)}
                    </div>
                  </div>
                  <StatusPill status={h.status} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid grid-3" style={{ marginTop: 16 }}>
        <Card
          className="span-2"
          title="Cash: last 6 months and 12-month projection"
          sub="Projection uses budgeted spend and planned income where set, otherwise the trailing average burn"
        >
          <div style={{ height: 260 }}>
            <ResponsiveContainer>
              <AreaChart data={cashSeries} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="cashFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--grid)" />
                <XAxis dataKey="label" {...axisProps} interval="preserveStartEnd" minTickGap={18} />
                <YAxis {...axisProps} axisLine={false} tickFormatter={compact} width={56} />
                <ReferenceLine y={0} stroke="var(--critical)" strokeWidth={1.5} />
                <Tooltip content={<ChartTooltip />} />
                <Area dataKey="actual" name="Cash (actual)" stroke="var(--series-1)" strokeWidth={2} fill="url(#cashFill)" dot={false} connectNulls={false} />
                <Area dataKey="projected" name="Cash (projected)" stroke="var(--series-1)" strokeWidth={2} strokeDasharray="5 4" fill="none" dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="spread">
            <Legend items={[{ label: 'Actual', color: 'var(--series-1)', line: true }, { label: 'Projected', color: 'var(--series-1)', dashed: true }]} />
            {firstNegative && (
              <span className="pill pill-critical">
                <span aria-hidden="true">‼</span> Projected below $0 in {firstNegative.label}
              </span>
            )}
          </div>
        </Card>

        <Card title="Spend by project, year to date" sub="Actual vs budget through this month">
          <div style={{ height: 230 }}>
            <ResponsiveContainer>
              <BarChart data={s.byProject} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barCategoryGap="30%">
                <CartesianGrid horizontal={false} stroke="var(--grid)" />
                <XAxis type="number" {...axisProps} tickFormatter={compact} />
                <YAxis type="category" dataKey="project" {...axisProps} width={108} />
                <Tooltip cursor={{ fill: 'var(--surface-hover)' }} content={<ChartTooltip />} />
                <Bar dataKey="budget" name="Budget" fill="var(--series-muted)" radius={[0, 4, 4, 0]} />
                <Bar dataKey="spend" name="Actual" radius={[0, 4, 4, 0]}>
                  {s.byProject.map((g) => (
                    <Cell key={g.project} fill={project && project !== 'All' && g.project !== project ? 'var(--series-muted)' : 'var(--series-1)'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <Legend items={[{ label: 'Actual', color: 'var(--series-1)' }, { label: 'Budget', color: 'var(--series-muted)' }]} />
        </Card>
      </div>

      <p className="small muted" style={{ marginTop: 16 }}>
        Net burn counts operating income (revenue, grants) against spend. Investment raises cash on hand but never reduces burn, so a funding round can’t make
        runway look longer than the operating pace supports.
      </p>
    </>
  );
}
