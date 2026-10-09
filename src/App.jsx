import { useEffect, useState } from 'react';
import { Select } from './components/ui.jsx';
import { PROJECTS } from './lib/finance.js';
import { useFinanceData } from './lib/useFinanceData.js';
import Overview from './pages/Overview.jsx';
import BudgetVsActual from './pages/BudgetVsActual.jsx';
import Transactions from './pages/Transactions.jsx';
import Budget from './pages/Budget.jsx';
import Sprints from './pages/Sprints.jsx';
import Settings from './pages/Settings.jsx';

const PAGES = [
  { id: 'overview', label: 'Overview', icon: '◎', title: 'Burn & runway', sub: 'How fast cash is going out and how long it lasts', comp: Overview, filter: true },
  { id: 'variance', label: 'Budget vs actual', icon: '⇅', title: 'Budget vs actual', sub: 'Where spend is landing against plan', comp: BudgetVsActual, filter: true },
  { id: 'transactions', label: 'Transactions', icon: '≡', title: 'Transactions', sub: 'Every dollar in and out', comp: Transactions, filter: true },
  { id: 'budget', label: 'Budget', icon: '▦', title: 'Budget', sub: 'Monthly plan by project and category', comp: Budget },
  { id: 'sprints', label: 'Sprints', icon: '⟲', title: 'Sprint spend', sub: 'What each sprint cost — feeds the PM burn-down', comp: Sprints },
  { id: 'settings', label: 'Settings', icon: '⚙', title: 'Settings', sub: 'Cash balance, sync and backups', comp: Settings },
];

function useHashRoute() {
  const read = () => (window.location.hash.replace('#/', '') || 'overview').split('?')[0];
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => setRoute(read());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return [route, (r) => (window.location.hash = `#/${r}`)];
}

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('pmsuite.theme') || 'system';
    } catch {
      return 'system';
    }
  });
  useEffect(() => {
    if (theme === 'system') document.documentElement.removeAttribute('data-theme');
    else document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('pmsuite.theme', theme);
    } catch {
      /* ignore */
    }
  }, [theme]);
  return [theme, setTheme];
}

export default function App() {
  const [route, go] = useHashRoute();
  const [theme, setTheme] = useTheme();
  const [project, setGame] = useState('All');
  const { data, sync, actions } = useFinanceData();
  const page = PAGES.find((p) => p.id === route) || PAGES[0];
  const Page = page.comp;

  const syncLabel = { loading: 'Connecting…', saving: 'Saving…', synced: 'Synced', offline: 'Local only', error: 'Not synced' }[sync.state];
  const syncColor = sync.state === 'synced' ? 'var(--good)' : sync.state === 'saving' || sync.state === 'loading' ? 'var(--warning)' : 'var(--serious)';

  return (
    <div className="shell">
      <nav className="sidebar" aria-label="Main">
        <div className="brand">
          <div className="brand-mark">B</div>
          <div>
            <div className="brand-name">Burnrate</div>
            <div className="brand-sub">Burn & budget</div>
          </div>
        </div>
        {PAGES.map((p) => (
          <button key={p.id} className="nav-btn" aria-current={p.id === page.id ? 'page' : undefined} onClick={() => go(p.id)}>
            <span className="nav-ico" aria-hidden="true">
              {p.icon}
            </span>
            {p.label}
          </button>
        ))}
        <div className="sidebar-foot">
          <span className="row" title={sync.message}>
            <i className="dot" style={{ background: syncColor }} /> {syncLabel}
          </span>
          <select className="select" value={theme} onChange={(e) => setTheme(e.target.value)} aria-label="Theme" style={{ background: 'var(--navy-2)', color: '#c9cbe6', border: 0 }}>
            <option value="system">System theme</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </nav>

      <main className="main">
        {data.demo && (
          <div className="banner no-print">
            <span>
              <b>Demo data</b> for Acme Labs, a fictional startup. Explore freely — or clear it, enter a cash balance and budgets, and import a bank CSV to use your own numbers.
            </span>
            <span className="row">
              <button className="btn btn-sm" onClick={() => go('settings')}>
                Set up
              </button>
              <button className="btn btn-sm" onClick={() => confirm('Remove all demo data and start empty?') && actions.clearDemo()}>
                Clear demo data
              </button>
            </span>
          </div>
        )}
        <header className="page-head">
          <div>
            <h1 className="page-title">{page.title}</h1>
            <p className="page-sub">{page.sub}</p>
          </div>
          {page.filter && (
            <div className="toolbar">
              <Select label="Project" value={project} onChange={setGame} options={[{ value: 'All', label: 'All projects' }, ...PROJECTS.map((g) => ({ value: g, label: g }))]} />
              <button className="btn" onClick={() => window.print()}>
                Print / PDF
              </button>
            </div>
          )}
        </header>
        <Page data={data} project={project} sync={sync} actions={actions} />
      </main>
    </div>
  );
}
