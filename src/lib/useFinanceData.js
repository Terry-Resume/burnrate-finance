// Loads and saves the Finance dataset.
//
// Source of truth is /api/data (Redis on Vercel) so the PM tracker and
// Insights see the same numbers. A localStorage copy keeps the app usable
// offline and in `vite dev` without the API; when the API is reachable the
// server copy wins on load, and every edit is pushed back (debounced).

import { useCallback, useEffect, useRef, useState } from 'react';
import { buildSeed } from './seed.js';
import { normalizeBudget, normalizeTransaction } from './finance.js';

const LS_KEY = 'burnrate.v1';
const API_KEY_LS = 'burnrate.apiKey';

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeLocal(data) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked — the API copy still holds the data */
  }
}
export function getApiKey() {
  try {
    return localStorage.getItem(API_KEY_LS) || '';
  } catch {
    return '';
  }
}
export function setApiKey(v) {
  try {
    localStorage.setItem(API_KEY_LS, v);
  } catch {
    /* ignore */
  }
}

export function useFinanceData() {
  const [data, setData] = useState(() => readLocal() || buildSeed());
  const [sync, setSync] = useState({ state: 'loading', backend: null, message: '' });
  const timer = useRef(null);
  const loaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/data')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((server) => {
        if (cancelled) return;
        const { backend, ...rest } = server;
        const local = readLocal();
        // Prefer whichever copy was edited most recently.
        const pick = local && local.updatedAt > (rest.updatedAt || '') && !local.demo ? local : rest;
        setData(pick);
        writeLocal(pick);
        setSync({ state: 'synced', backend, message: backend === 'memory' ? 'API in demo memory — add Upstash to persist' : 'Synced' });
        loaded.current = true;
        if (pick === local) push(local); // local was newer — send it up
      })
      .catch(() => {
        if (cancelled) return;
        setSync({ state: 'offline', backend: null, message: 'API unreachable — saving in this browser only' });
        loaded.current = true;
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const push = useCallback(async (next) => {
    try {
      setSync((s) => ({ ...s, state: 'saving' }));
      const r = await fetch('/api/data', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'x-api-key': getApiKey() },
        body: JSON.stringify(next),
      });
      if (r.status === 401) return setSync((s) => ({ ...s, state: 'error', message: 'Read-only demo — your changes are saved in this browser only' }));
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      setSync({ state: 'synced', backend: j.backend, message: j.backend === 'memory' ? 'API in demo memory — add Upstash to persist' : 'Synced' });
    } catch {
      setSync((s) => ({ ...s, state: 'offline', message: 'API unreachable — saving in this browser only' }));
    }
  }, []);

  const update = useCallback(
    (fn) => {
      setData((prev) => {
        const next = { ...fn(prev), updatedAt: new Date().toISOString() };
        writeLocal(next);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => push(next), 600);
        return next;
      });
    },
    [push],
  );

  const actions = {
    addTransactions: (list) =>
      update((d) => ({ ...d, transactions: [...d.transactions, ...list.map(normalizeTransaction)].sort((a, b) => a.date.localeCompare(b.date)) })),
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
    clearDemo: () => update(() => ({ demo: false, settings: { cashOnHand: 0, cashAsOf: new Date().toISOString().slice(0, 10), currency: 'USD', company: 'My company' }, budgets: [], transactions: [] })),
    loadDemo: () => update(() => buildSeed()),
    replaceAll: (next) => update(() => ({ ...next, demo: false })),
    retrySync: () => push(data),
  };

  return { data, sync, actions };
}
