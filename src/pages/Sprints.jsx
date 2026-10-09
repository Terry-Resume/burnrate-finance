import { useMemo, useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Card, ChartTooltip, Kpi, Legend, Money, StatusPill, axisProps } from '../components/ui.jsx';
import { PROJECTS, fmtMoney, sprintCost, todayISO } from '../lib/finance.js';

const shortDate = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function Sprints({ data, actions }) {
  const sprints = data.sprints || [];
  const today = todayISO();
  const current = sprints.find((s) => s.start <= today && s.end >= today) || sprints[0];
  const [selectedId, setSelectedId] = useState(current?.id);
  const selected = sprints.find((s) => s.id === selectedId) || current;
  const [form, setForm] = useState({ name: '', start: today, end: today, project: 'All' });

  const cost = useMemo(() => (selected ? sprintCost(data, { start: selected.start, end: selected.end, project: selected.project, asOf: today }) : null), [data, selected, today]);
  const all = useMemo(() => sprints.map((s) => ({ ...s, cost: sprintCost(data, { start: s.start, end: s.end, project: s.project, asOf: today }) })), [data, sprints, today]);

  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  return (
    <>
      <div className="grid grid-3">
        <Card className="span-2" title="Sprint spend" sub="Cost of each sprint window against its pro-rated monthly budget. The PM tracker's burn-down reads these same numbers.">
          {all.length === 0 ? (
            <div className="empty">No sprints yet. Add one on the right, or let the PM tracker push its sprints here.</div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Sprint</th>
                    <th>Dates</th>
                    <th>Project</th>
                    <th className="num">Budget</th>
                    <th className="num">Spent</th>
                    <th>Status</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {all.map((s) => (
                    <tr key={s.id} onClick={() => setSelectedId(s.id)} style={{ cursor: 'pointer', background: s.id === selected?.id ? 'var(--accent-2-wash)' : undefined }}>
                      <td style={{ fontWeight: 600 }}>
                        {s.name}
                        {s.start <= today && s.end >= today && <span className="pill pill-neutral" style={{ marginLeft: 6 }}>Current</span>}
                      </td>
                      <td className="small">
                        {shortDate(s.start)} – {shortDate(s.end)}
                      </td>
                      <td>{s.project}</td>
                      <td className="num">{fmtMoney(s.cost.budget)}</td>
                      <td className="num">{fmtMoney(s.cost.actual)}</td>
                      <td>
                        <StatusPill status={s.cost.status} />
                      </td>
                      <td>
                        <button
                          className="btn btn-ghost btn-sm"
                          aria-label={`Remove ${s.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            actions.removeSprint(s.id);
                          }}
                        >
                          ✕
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Add sprint window">
          <form
            style={{ display: 'grid', gap: 10 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (form.end < form.start) return;
              actions.saveSprint({ ...form, name: form.name || `Sprint ${sprints.length + 1}` });
              setForm({ ...form, name: '' });
            }}
          >
            <label className="field">
              Name
              <input className="input" value={form.name} placeholder={`Sprint ${sprints.length + 1}`} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </label>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <label className="field">
                Start
                <input className="input" type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </label>
              <label className="field">
                End
                <input className="input" type="date" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </label>
            </div>
            <label className="field">
              Project
              <select className="select" value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>
                {['All', ...PROJECTS].map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            {form.end < form.start && <div className="small" style={{ color: 'var(--critical-ink)' }}>End must be after start.</div>}
            <button className="btn btn-primary" type="submit">
              Save sprint
            </button>
          </form>
          <p className="small muted" style={{ marginTop: 12 }}>
            PM tracker endpoint:
            <br />
            <code style={{ fontFamily: 'var(--mono)', fontSize: 11, wordBreak: 'break-all' }}>
              {origin}/api/finance?view=sprint-cost&start=…&end=…
            </code>
          </p>
        </Card>
      </div>

      {cost && (
        <>
          <div className="grid grid-4" style={{ marginTop: 16 }}>
            <Kpi label={`${selected.name} budget`} value={<Money value={cost.budget} />} foot={`Pro-rated from monthly budgets · ${selected.project}`} />
            <Kpi
              label="Spent so far"
              value={<Money value={cost.actual} />}
              foot={
                <>
                  <StatusPill status={cost.status} />
                  {cost.inProgress ? `vs ${fmtMoney(cost.plannedToDate)} planned to date` : 'final'}
                </>
              }
            />
            <Kpi label="Remaining" value={<Money value={cost.remaining} />} tone={cost.remaining < 0 ? 'critical' : undefined} foot={cost.remaining < 0 ? 'over the sprint budget' : 'left in this sprint'} />
            <Card title="Top costs">
              {cost.byCategory.length === 0 ? (
                <div className="small muted">No spend yet.</div>
              ) : (
                cost.byCategory
                  .sort((a, b) => b.actual - a.actual)
                  .slice(0, 3)
                  .map((c) => (
                    <div className="spread small" key={c.category}>
                      <span>{c.category}</span>
                      <b className="num">{fmtMoney(c.actual)}</b>
                    </div>
                  ))
              )}
            </Card>
          </div>
          <Card title={`${selected.name}: cumulative spend vs plan`} sub="Plan spreads the sprint budget evenly across its days" style={{ marginTop: 16 }}>
            <div style={{ height: 240 }}>
              <ResponsiveContainer>
                <LineChart data={cost.daily} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--grid)" />
                  <XAxis dataKey="date" {...axisProps} tickFormatter={shortDate} minTickGap={20} />
                  <YAxis {...axisProps} axisLine={false} tickFormatter={(v) => fmtMoney(v, { compact: true })} width={56} />
                  <Tooltip content={<ChartTooltip labelFormat={shortDate} />} />
                  <Line dataKey="plannedSpend" name="Planned" stroke="var(--ink-3)" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                  <Line dataKey="spend" name="Actual" stroke="var(--series-1)" strokeWidth={2} dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <Legend items={[{ label: 'Actual', color: 'var(--series-1)', line: true }, { label: 'Planned', color: 'var(--ink-3)', dashed: true }]} />
          </Card>
        </>
      )}
    </>
  );
}
