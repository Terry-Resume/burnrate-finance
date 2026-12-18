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
  { id: 'sprints', label: 'Sprints', icon: '⟲', title: 'Sprint spend', sub: 'What each sprint cost, with dates from Projects', comp: Sprints },
  { id: 'settings', label: 'Settings', icon: '⚙', title: 'Settings', sub: 'Cash balance and backups', comp: Settings },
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

export default function App() {
  const [route, go] = useHashRoute();
  const [project, setGame] = useState('All');
  const { data, actions } = useFinanceData();
  const page = PAGES.find((p) => p.id === route) || PAGES[0];
  const Page = page.comp;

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
      </nav>

      <main className="main">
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
        <Page data={data} project={project} actions={actions} />
      </main>
    </div>
  );
}
