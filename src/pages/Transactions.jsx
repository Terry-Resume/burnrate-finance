import { useMemo, useRef, useState } from 'react';
import Papa from 'papaparse';
import { Card, Select } from '../components/ui.jsx';
import { EXPENSE_CATEGORIES, PROJECTS, INCOME_CATEGORIES, fmtMoney, mapCsvRows, todayISO } from '../lib/finance.js';

const blank = () => ({ date: todayISO(), type: 'expense', project: 'Shared', category: EXPENSE_CATEGORIES[0], vendor: '', description: '', amount: '' });

export default function Transactions({ data, project, actions }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState('all');
  const [month, setMonth] = useState('');
  const [form, setForm] = useState(blank);
  const [preview, setPreview] = useState(null);
  const [importProject, setImportProject] = useState('Shared');
  const [over, setOver] = useState(false);
  const fileRef = useRef();

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return data.transactions
      .filter((t) => !project || project === 'All' || t.project === project)
      .filter((t) => type === 'all' || t.type === type)
      .filter((t) => !month || t.date.startsWith(month))
      .filter((t) => !needle || `${t.vendor} ${t.description} ${t.category}`.toLowerCase().includes(needle))
      .slice()
      .reverse();
  }, [data.transactions, project, type, month, q]);

  const totalOut = rows.filter((r) => r.type === 'expense').reduce((a, r) => a + r.amount, 0);
  const totalIn = rows.filter((r) => r.type === 'income').reduce((a, r) => a + r.amount, 0);

  const submit = (e) => {
    e.preventDefault();
    if (!Number(form.amount)) return;
    actions.addTransactions([form]);
    setForm({ ...blank(), date: form.date, project: form.project, type: form.type, category: form.category });
  };

  const parseFile = (file) => {
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const mapped = mapCsvRows(res.data);
        setPreview({ name: file.name, rows: mapped, skipped: res.data.length - mapped.length });
      },
    });
  };

  const confirmImport = () => {
    const rows = preview.rows.map((r) => ({ ...r, project: r.project === 'Shared' ? importProject : r.project }));
    actions.addTransactions(rows);
    setPreview(null);
  };

  const cats = form.type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <div className="grid grid-3">
      <div className="span-2" style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
        <Card
          title="Transactions"
          sub={`${rows.length} shown · ${fmtMoney(totalOut)} out · ${fmtMoney(totalIn)} in`}
          action={
            <div className="toolbar">
              <input className="input" placeholder="Search vendor, memo…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search" />
              <Select label="Type" value={type} onChange={setType} options={[{ value: 'all', label: 'All types' }, { value: 'expense', label: 'Expenses' }, { value: 'income', label: 'Income' }]} />
              <input className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" />
            </div>
          }
        >
          <div className="table-wrap" style={{ maxHeight: 560 }}>
            <table className="data">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Vendor</th>
                  <th>Category</th>
                  <th>Project</th>
                  <th className="num">Amount</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 400).map((t) => (
                  <tr key={t.id}>
                    <td className="num" style={{ textAlign: 'left' }}>{t.date}</td>
                    <td>
                      <div style={{ fontWeight: 550 }}>{t.vendor || '—'}</div>
                      {t.description && <div className="small muted">{t.description}</div>}
                    </td>
                    <td>{t.category}</td>
                    <td>
                      <select className="select" value={t.project} onChange={(e) => actions.updateTransaction(t.id, { project: e.target.value })} aria-label="Project" style={{ padding: '3px 6px' }}>
                        {PROJECTS.map((g) => (
                          <option key={g}>{g}</option>
                        ))}
                      </select>
                    </td>
                    <td className="num" style={{ color: t.type === 'income' ? 'var(--good-ink)' : undefined, fontWeight: 600 }}>
                      {t.type === 'income' ? '+' : '−'}
                      {fmtMoney(t.amount)}
                    </td>
                    <td>
                      <button className="btn btn-ghost btn-sm" onClick={() => actions.removeTransaction(t.id)} aria-label={`Remove ${t.vendor} ${t.date}`}>
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <div className="empty">No transactions match.</div>}
            {rows.length > 400 && <div className="empty small">Showing the latest 400 — narrow with filters to see more.</div>}
          </div>
        </Card>
      </div>

      <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
        <Card title="Add transaction">
          <form onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <label className="field">
                Date
                <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
              </label>
              <label className="field">
                Type
                <select className="select" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value, category: e.target.value === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0] })}>
                  <option value="expense">Expense</option>
                  <option value="income">Income</option>
                </select>
              </label>
            </div>
            <label className="field">
              Amount (USD)
              <input className="input" inputMode="decimal" placeholder="0.00" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            </label>
            <label className="field">
              Vendor / source
              <input className="input" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
            </label>
            <div className="grid grid-2" style={{ gap: 10 }}>
              <label className="field">
                Category
                <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {cats.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="field">
                Project
                <select className="select" value={form.project} onChange={(e) => setForm({ ...form, project: e.target.value })}>
                  {PROJECTS.map((g) => (
                    <option key={g}>{g}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              Memo
              <input className="input" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </label>
            <button className="btn btn-primary" type="submit">
              Add
            </button>
          </form>
        </Card>

        <Card title="Import CSV" sub="Bank, card or expense exports — columns are matched automatically">
          {!preview ? (
            <div
              className={`drop ${over ? 'over' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                parseFile(e.dataTransfer.files[0]);
              }}
            >
              Drop a .csv here or click to choose
              <div className="small muted" style={{ marginTop: 6 }}>
                Needs a date and amount column. Negative = expense when amounts are signed.
              </div>
              <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => parseFile(e.target.files[0])} />
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              <div className="small">
                <b>{preview.name}</b>: {preview.rows.length} transactions ready
                {preview.skipped > 0 && <span className="muted"> · {preview.skipped} rows skipped (no date or amount)</span>}
              </div>
              <div className="table-wrap" style={{ maxHeight: 180 }}>
                <table className="data">
                  <tbody>
                    {preview.rows.slice(0, 6).map((r) => (
                      <tr key={r.id}>
                        <td>{r.date}</td>
                        <td>{r.vendor}</td>
                        <td className="num">
                          {r.type === 'income' ? '+' : '−'}
                          {fmtMoney(r.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <label className="field">
                Assign rows without a project column to
                <Select value={importProject} onChange={setImportProject} options={PROJECTS} />
              </label>
              <div className="row">
                <button className="btn btn-primary" onClick={confirmImport} disabled={!preview.rows.length}>
                  Import {preview.rows.length}
                </button>
                <button className="btn" onClick={() => setPreview(null)}>
                  Cancel
                </button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
