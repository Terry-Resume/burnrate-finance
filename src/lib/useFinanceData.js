// Finance data is a shared collection. Sprint dates come from Projects, and
// Projects and Analytics read spending from here.

import { useCallback, useMemo } from 'react';
import { useCollection } from '../../studio/react.jsx';
import { financeData } from '../../studio/index.js';
import { buildSeed } from './seed.js';
import { normalizeBudget, normalizeTransaction } from './finance.js';

export function useFinanceData() {
  const [stored, save] = useCollection('finance');
  const [workspace] = useCollection('workspace');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const data = useMemo(() => financeData(), [stored, workspace]);

  const update = useCallback(
    (fn, note) => save((prev) => ({ ...fn(prev), updatedAt: new Date().toISOString() }), note),
    [save],
  );

  const actions = {
    addTransactions: (list) =>
      update((d) => ({ ...d, transactions: [...d.transactions, ...list.map(normalizeTransaction)].sort((a, b) => a.date.localeCompare(b.date)) }), list.length === 1 ? `Added ${list[0].vendor || list[0].category}, $${Math.abs(Number(list[0].amount) || 0).toLocaleString('en-US')}` : `Imported ${list.length} transactions`),
    updateTransaction: (id, patch) => update((d) => ({ ...d, transactions: d.transactions.map((t) => (t.id === id ? normalizeTransaction({ ...t, ...patch }) : t)) })),
    removeTransaction: (id) => update((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) })),
    setBudget: (month, project, category, amount, kind = 'expense') =>
      update((d) => {
        const i = d.budgets.findIndex((b) => b.month === month && b.project === project && b.category === category && b.kind === kind);
        const budgets = [...d.budgets];
        if (i >= 0) budgets[i] = { ...budgets[i], amount: Math.max(0, Number(amount) || 0) };
        else budgets.push(normalizeBudget({ month, project, category, amount, kind }));
        return { ...d, budgets: budgets.filter((b) => b.amount > 0) };
      }),
    copyBudgetMonth: (fromMonth, toMonth) =>
      update((d) => {
        const keep = d.budgets.filter((b) => b.month !== toMonth);
        const copied = d.budgets.filter((b) => b.month === fromMonth).map((b, i) => normalizeBudget({ ...b, id: undefined, month: toMonth }, i));
        return { ...d, budgets: [...keep, ...copied] };
      }),
    saveSprint: (sp) =>
      update((d) => {
        const sprints = [...(d.sprints || [])];
        const i = sprints.findIndex((x) => x.id === sp.id);
        const clean = { id: sp.id || `sp_${Date.now().toString(36)}`, name: sp.name || 'Sprint', start: sp.start, end: sp.end, project: sp.project || 'All', source: sp.source || 'manual' };
        if (i >= 0) sprints[i] = clean;
        else sprints.push(clean);
        sprints.sort((a, b) => b.start.localeCompare(a.start));
        return { ...d, sprints };
      }),
    removeSprint: (id) => update((d) => ({ ...d, sprints: (d.sprints || []).filter((x) => x.id !== id) })),
    updateSettings: (patch) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
    clearDemo: () => update(() => ({ demo: false, settings: { cashOnHand: 0, cashAsOf: new Date().toISOString().slice(0, 10), currency: 'USD', company: 'My studio' }, budgets: [], transactions: [] })),
    loadDemo: () => update(() => buildSeed()),
    replaceAll: (next) => update(() => ({ ...next, demo: false })),
  };

  return { data, actions };
}
