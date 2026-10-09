import { useRef, useState } from 'react';
import { Card } from '../components/ui.jsx';
import { getApiKey, setApiKey } from '../lib/useFinanceData.js';

export default function Settings({ data, sync, actions }) {
  const [cash, setCash] = useState(String(data.settings?.cashOnHand ?? ''));
  const [asOf, setAsOf] = useState(data.settings?.cashAsOf || '');
  const [key, setKey] = useState(getApiKey());
  const [saved, setSaved] = useState('');
  const fileRef = useRef();
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const flash = (m) => {
    setSaved(m);
    setTimeout(() => setSaved(''), 2500);
  };

  const backup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `burnrate-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const restore = (file) => {
    if (!file) return;
    file.text().then((txt) => {
      try {
        const parsed = JSON.parse(txt);
        if (!Array.isArray(parsed.transactions) || !Array.isArray(parsed.budgets)) throw new Error('Not a Burnrate backup');
        actions.replaceAll(parsed);
        flash('Backup restored');
      } catch (e) {
        flash(`Restore failed: ${e.message}`);
      }
    });
  };

  return (
    <div className="grid grid-2">
      <Card title="Cash balance" sub="Enter the bank balance on a specific date. Transactions after that date adjust it automatically.">
        <form
          style={{ display: 'grid', gap: 10 }}
          onSubmit={(e) => {
            e.preventDefault();
            actions.updateSettings({ cashOnHand: Number(String(cash).replace(/[$,\s]/g, '')) || 0, cashAsOf: asOf });
            flash('Cash balance saved');
          }}
        >
          <div className="grid grid-2" style={{ gap: 10 }}>
            <label className="field">
              Balance (USD)
              <input className="input" inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value)} />
            </label>
            <label className="field">
              As of
              <input className="input" type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} />
            </label>
          </div>
          <button className="btn btn-primary" type="submit" style={{ justifySelf: 'start' }}>
            Save balance
          </button>
        </form>
      </Card>

      <Card title="Sync" sub="Finance data lives in the API so the PM tracker and Insights read the same numbers.">
        <div style={{ display: 'grid', gap: 10 }}>
          <div className="spread">
            <span>
              Status: <b>{sync.state}</b>
              {sync.backend && <span className="muted"> · {sync.backend === 'redis' ? 'Upstash Redis' : 'demo memory'}</span>}
            </span>
            <button className="btn btn-sm" onClick={actions.retrySync}>
              Sync now
            </button>
          </div>
          {sync.message && <div className="small muted">{sync.message}</div>}
          <label className="field">
            API key (only needed if WRITE_API_KEY is set on Vercel)
            <div className="row">
              <input className="input" type="password" value={key} onChange={(e) => setKey(e.target.value)} style={{ flex: 1 }} autoComplete="off" />
              <button
                className="btn"
                onClick={() => {
                  setApiKey(key);
                  actions.retrySync();
                  flash('Key saved in this browser');
                }}
              >
                Save
              </button>
            </div>
          </label>
        </div>
      </Card>

      <Card title="Backup & data">
        <div className="toolbar">
          <button className="btn" onClick={backup}>
            Download backup (.json)
          </button>
          <button className="btn" onClick={() => fileRef.current?.click()}>
            Restore backup…
          </button>
          <input ref={fileRef} type="file" accept="application/json" hidden onChange={(e) => restore(e.target.files[0])} />
          {data.demo ? (
            <button className="btn" onClick={() => confirm('Remove all demo data and start empty?') && actions.clearDemo()}>
              Clear demo data
            </button>
          ) : (
            <button className="btn" onClick={() => confirm('Replace everything with demo data? Download a backup first.') && actions.loadDemo()}>
              Load demo data
            </button>
          )}
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>
          {data.transactions.length} transactions · {data.budgets.length} budget lines · {(data.sprints || []).length} sprints
        </p>
      </Card>

      <Card title="API for other tools" sub="Read-only views. Add the calling app's origin to ALLOWED_ORIGINS on Vercel.">
        <div className="small" style={{ fontFamily: 'var(--mono)', display: 'grid', gap: 6, wordBreak: 'break-all' }}>
          <span>{origin}/api/finance?view=summary</span>
          <span>{origin}/api/finance?view=projection&months=12</span>
          <span>{origin}/api/finance?view=budget-vs-actual&from=YYYY-MM&to=YYYY-MM&groupBy=category</span>
          <span>{origin}/api/finance?view=sprint-cost&start=YYYY-MM-DD&end=YYYY-MM-DD&project=Last%20Light</span>
          <span>{origin}/api/finance?view=dataset&name=transactions</span>
        </div>
      </Card>
      {saved && (
        <div className="pill pill-good" role="status" style={{ position: 'fixed', bottom: 20, right: 20, padding: '8px 14px' }}>
          ✓ {saved}
        </div>
      )}
    </div>
  );
}
