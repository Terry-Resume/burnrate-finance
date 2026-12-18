import { useRef, useState } from 'react';
import { Card } from '../components/ui.jsx';

export default function Settings({ data, actions }) {
  const [cash, setCash] = useState(String(data.settings?.cashOnHand ?? ''));
  const [asOf, setAsOf] = useState(data.settings?.cashAsOf || '');
  const [saved, setSaved] = useState('');
  const fileRef = useRef();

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
            <button className="btn" onClick={() => confirm('Remove all sample data and start empty?') && actions.clearDemo()}>
              Clear sample data
            </button>
          ) : (
            <button className="btn" onClick={() => confirm('Replace everything with sample data? Download a backup first.') && actions.loadDemo()}>
              Load sample data
            </button>
          )}
        </div>
        <p className="small muted" style={{ marginTop: 10 }}>
          {data.transactions.length} transactions · {data.budgets.length} budget lines · {(data.sprints || []).length} sprints
        </p>
      </Card>

      {saved && (
        <div className="pill pill-good" role="status" style={{ position: 'fixed', bottom: 20, right: 20, padding: '8px 14px' }}>
          ✓ {saved}
        </div>
      )}
    </div>
  );
}
