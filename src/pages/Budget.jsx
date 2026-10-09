import { useMemo, useState } from 'react';
import { Card } from '../components/ui.jsx';
import { EXPENSE_CATEGORIES, PROJECTS, INCOME_CATEGORIES, addMonths, fmtMoney, monthKey, monthLabel, todayISO } from '../lib/finance.js';

function Cell({ value, onCommit, label }) {
  const [draft, setDraft] = useState(null);
  return (
    <input
      className="input num"
      aria-label={label}
      inputMode="decimal"
      style={{ width: '100%', padding: '5px 8px' }}
      value={draft ?? (value ? String(value) : '')}
      placeholder="0"
      onFocus={(e) => e.target.select()}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft != null) onCommit(Number(String(draft).replace(/[$,\s]/g, '')) || 0);
        setDraft(null);
      }}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
    />
  );
}

export default function Budget({ data, actions }) {
  const [month, setMonth] = useState(monthKey(todayISO()));
  const [repeat, setRepeat] = useState(3);

  const lookup = useMemo(() => {
    const m = new Map();
    for (const b of data.budgets.filter((b) => b.month === month)) m.set(`${b.kind}|${b.project}|${b.category}`, b.amount);
    return m;
  }, [data.budgets, month]);
  const get = (kind, project, cat) => lookup.get(`${kind}|${project}|${cat}`) || 0;

  const colTotal = (project) => EXPENSE_CATEGORIES.reduce((a, c) => a + get('expense', project, c), 0);
  const rowTotal = (cat) => PROJECTS.reduce((a, g) => a + get('expense', g, cat), 0);
  const grand = PROJECTS.reduce((a, g) => a + colTotal(g), 0);
  const incomeTotal = INCOME_CATEGORIES.reduce((a, c) => a + PROJECTS.reduce((x, g) => x + get('income', g, c), 0), 0);

  const repeatForward = () => {
    for (let i = 1; i <= repeat; i++) actions.copyBudgetMonth(month, addMonths(month, i));
  };

  return (
    <>
      <div className="toolbar" style={{ marginBottom: 16 }}>
        <button className="btn" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month">
          ←
        </button>
        <input className="input" type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} aria-label="Budget month" />
        <button className="btn" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month">
          →
        </button>
        <button className="btn" onClick={() => actions.copyBudgetMonth(addMonths(month, -1), month)}>
          Copy from {monthLabel(addMonths(month, -1))}
        </button>
        <span className="row" style={{ marginLeft: 'auto' }}>
          <span className="small muted">Repeat this month for the next</span>
          <input className="input" type="number" min={1} max={24} value={repeat} onChange={(e) => setRepeat(Math.max(1, Math.min(24, Number(e.target.value) || 1)))} style={{ width: 64 }} aria-label="Months to repeat" />
          <span className="small muted">months</span>
          <button className="btn" onClick={repeatForward}>
            Apply
          </button>
        </span>
      </div>

      <Card title={`Spending budget · ${monthLabel(month)}`} sub="Click a cell to edit. Totals update as you go; changes save automatically.">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Category</th>
                {PROJECTS.map((g) => (
                  <th key={g} className="num">
                    {g}
                  </th>
                ))}
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {EXPENSE_CATEGORIES.map((cat) => (
                <tr key={cat}>
                  <td style={{ fontWeight: 550, whiteSpace: 'nowrap' }}>{cat}</td>
                  {PROJECTS.map((g) => (
                    <td key={g} style={{ minWidth: 110 }}>
                      <Cell value={get('expense', g, cat)} label={`${cat} for ${g}`} onCommit={(v) => actions.setBudget(month, g, cat, v)} />
                    </td>
                  ))}
                  <td className="num" style={{ fontWeight: 600 }}>
                    {fmtMoney(rowTotal(cat))}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total</td>
                {PROJECTS.map((g) => (
                  <td key={g} className="num">
                    {fmtMoney(colTotal(g))}
                  </td>
                ))}
                <td className="num">{fmtMoney(grand)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>

      <Card title={`Planned income · ${monthLabel(month)}`} sub="Expected cash in (customer revenue, investor tranches, grants). Used only by the cash projection." style={{ marginTop: 16 }}>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Source</th>
                {PROJECTS.map((g) => (
                  <th key={g} className="num">
                    {g}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {INCOME_CATEGORIES.map((cat) => (
                <tr key={cat}>
                  <td style={{ fontWeight: 550 }}>{cat}</td>
                  {PROJECTS.map((g) => (
                    <td key={g} style={{ minWidth: 110 }}>
                      <Cell value={get('income', g, cat)} label={`${cat} income for ${g}`} onCommit={(v) => actions.setBudget(month, g, cat, v, 'income')} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td>Total planned income</td>
                <td className="num" colSpan={PROJECTS.length}>
                  {fmtMoney(incomeTotal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Card>
    </>
  );
}
