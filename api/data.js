// /api/data — the Finance dataset (settings, budgets, transactions).
//
//   GET                       → full dataset (seeded demo data if nothing saved)
//   PUT   { settings, budgets, transactions }   → replace (requires key)
//   POST  { transactions: [...] }              → append transactions (requires key)
//         { budgets: [...] }                   → upsert budget lines by month+project+category
//         { sprints: [{ id, name, start, end, project }] } → upsert sprint windows (from the PM tracker)
//
// The browser app saves here so the PM tracker and Insights read the same numbers.

import { cors, requireKey, readBody } from './_lib/http.js';
import { getJSON, setJSON, backend } from './_lib/store.js';
import { normalizeBudget, normalizeSprint, normalizeTransaction } from '../src/lib/finance.js';
import { buildSeed } from '../src/lib/seed.js';

export async function loadData() {
  const saved = await getJSON('finance');
  return saved || buildSeed();
}

export default async function handler(req, res) {
  if (cors(req, res)) return;
  try {
    if (req.method === 'GET') {
      const data = await loadData();
      return res.status(200).json({ backend, ...data });
    }

    if (!requireKey(req, res)) return;
    const body = await readBody(req);

    if (req.method === 'PUT') {
      const data = {
        demo: Boolean(body.demo),
        settings: body.settings || {},
        budgets: (body.budgets || []).map(normalizeBudget),
        transactions: (body.transactions || []).map(normalizeTransaction),
        sprints: (body.sprints || []).map(normalizeSprint).filter(Boolean),
        updatedAt: new Date().toISOString(),
      };
      await setJSON('finance', data);
      return res.status(200).json({ ok: true, backend, counts: { budgets: data.budgets.length, transactions: data.transactions.length } });
    }

    if (req.method === 'POST') {
      const data = await loadData();
      const added = (body.transactions || []).map(normalizeTransaction);
      const ids = new Set(data.transactions.map((t) => t.id));
      data.transactions.push(...added.filter((t) => !ids.has(t.id)));
      for (const b of (body.budgets || []).map(normalizeBudget)) {
        const i = data.budgets.findIndex((x) => x.month === b.month && x.project === b.project && x.category === b.category && x.kind === b.kind);
        if (i >= 0) data.budgets[i] = { ...data.budgets[i], amount: b.amount };
        else data.budgets.push(b);
      }
      // Sprints pushed by the PM tracker: upsert by id so the Finance app lists
      // the same sprint windows the burn-down report uses.
      data.sprints = data.sprints || [];
      for (const sp of (body.sprints || []).map(normalizeSprint).filter(Boolean)) {
        const i = data.sprints.findIndex((x) => x.id === sp.id);
        if (i >= 0) data.sprints[i] = sp;
        else data.sprints.push(sp);
      }
      data.sprints.sort((a, b) => b.start.localeCompare(a.start));
      data.transactions.sort((a, b) => a.date.localeCompare(b.date));
      data.updatedAt = new Date().toISOString();
      await setJSON('finance', data);
      return res.status(200).json({ ok: true, backend, added: added.length });
    }

    res.setHeader('Allow', 'GET,PUT,POST,OPTIONS');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
