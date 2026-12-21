import { useMemo, useState } from 'react';
import { useCollection } from '../../studio/react.jsx';
import { Card } from './ui.jsx';
import { addMonths, computeSummary, fmtMoney, monthKey, monthLabel, todayISO } from '../lib/finance.js';
import { roleMonthlyCost, scenarioRunway } from '../lib/scenario.js';

const MONTHS_AHEAD = [0, 1, 2, 3, 4, 5, 6];
const zeroDate = (months) => {
  const d = new Date();
  d.setDate(d.getDate() + Math.round(months * 30.4375));
  return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
};

/** Runway under a change the founder is weighing: a hire, a new cost, or money coming in. */
export default function WhatIf({ data }) {
  const asOf = todayISO();
  const thisMonth = monthKey(asOf);
  const company = useMemo(() => computeSummary(data, { asOf }), [data, asOf]);
  const [roles] = useCollection('openings');
  const [extra, setExtra] = useState('');
  const [startIn, setStartIn] = useState(1);
  const [oneOff, setOneOff] = useState('');
  const [oneOffIn, setOneOffIn] = useState(2);
  const [roleId, setRoleId] = useState('');

  const base = { cash: company.cashOnHand, netBurn: company.avgNetBurn };
  const now = scenarioRunway(base);
  const next = scenarioRunway({ ...base, extraMonthly: Number(extra) || 0, startIn, oneOff: Number(oneOff) || 0, oneOffIn });
  const changed = (Number(extra) || 0) !== 0 || (Number(oneOff) || 0) !== 0;
  const delta = now != null && next != null ? next - now : null;

  const pickRole = (id) => {
    setRoleId(id);
    const r = roles.find((x) => x.id === id);
    if (r) setExtra(String(roleMonthlyCost(r.pay)));
  };
  const month = (n) => (n === 0 ? `This month (${monthLabel(thisMonth)})` : monthLabel(addMonths(thisMonth, n)));
  const fmtRunway = (m) => (m == null ? 'cash-flow positive' : `${m.toFixed(1)} months, $0 around ${zeroDate(m)}`);
  const picked = roles.find((x) => x.id === roleId);

  return (
    <Card title="What if" sub="Runway if something changes. Starts from today's cash and the 3-month company net burn." style={{ marginTop: 16 }}>
      <div className="whatif">
        <div className="whatif-inputs">
          <label className="field">
            Fill from an open role in People
            <select className="select" value={roleId} onChange={(e) => pickRole(e.target.value)}>
              <option value="">Choose a role</option>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.title}: {r.pay}</option>)}
            </select>
          </label>
          <label className="field">
            New monthly cost ($)
            <input className="input" inputMode="numeric" value={extra} onChange={(e) => { setExtra(e.target.value.replace(/[^\d.-]/g, '')); setRoleId(''); }} placeholder="e.g. 8958" />
          </label>
          <label className="field">
            Starting
            <select className="select" value={startIn} onChange={(e) => setStartIn(Number(e.target.value))}>
              {MONTHS_AHEAD.map((n) => <option key={n} value={n}>{month(n)}</option>)}
            </select>
          </label>
          <label className="field">
            One-time money in ($)
            <input className="input" inputMode="numeric" value={oneOff} onChange={(e) => setOneOff(e.target.value.replace(/[^\d.-]/g, ''))} placeholder="e.g. a grant" />
          </label>
          <label className="field">
            Arriving
            <select className="select" value={oneOffIn} onChange={(e) => setOneOffIn(Number(e.target.value))}>
              {MONTHS_AHEAD.map((n) => <option key={n} value={n}>{month(n)}</option>)}
            </select>
          </label>
        </div>
        <div className="whatif-result" aria-live="polite">
          <div className="kpi-label">Runway today</div>
          <div className="whatif-now">{fmtRunway(now)}</div>
          <div className="kpi-label" style={{ marginTop: 12 }}>With this change</div>
          <div className="kpi-value" style={delta != null && delta < 0 ? { color: 'var(--critical-ink)' } : undefined}>
            {changed ? (next == null ? 'Cash-flow +' : `${next.toFixed(1)} mo`) : '—'}
          </div>
          <p className="kpi-foot">
            {!changed ? 'Pick a role or enter a cost to compare.'
              : next == null ? 'Income would cover spend at this pace.'
              : <>$0 around {zeroDate(next)}{delta != null ? `, ${Math.abs(delta).toFixed(1)} months ${delta < 0 ? 'sooner' : 'later'}` : ''}.</>}
          </p>
          {picked && roleMonthlyCost(picked.pay) === 0 && <p className="kpi-foot">This role is paid in revenue share, so it costs no cash until there is revenue.</p>}
          {picked && roleMonthlyCost(picked.pay) > 0 && <p className="kpi-foot">Costed at the midpoint of {picked.pay}, {fmtMoney(roleMonthlyCost(picked.pay))} a month before taxes and benefits.</p>}
        </div>
      </div>
    </Card>
  );
}
