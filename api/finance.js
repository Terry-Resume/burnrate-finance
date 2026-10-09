// /api/finance — read-only computed views for other tools (Prism, the PM burn-down).
//
//   ?view=summary[&project=Mobile App][&asOf=2026-10-08]
//       cash on hand, trailing burn, runway, MTD and YTD vs budget, spend by project
//   ?view=projection[&months=12]
//       month-by-month cash projection
//   ?view=budget-vs-actual&from=2026-07&to=2026-09[&groupBy=category|project|month][&project=…]
//   ?view=sprint-cost&start=2026-10-01&end=2026-10-14[&project=Mobile App]
//       ← used by the PM tracker's burn-down report
//   ?view=dataset&name=transactions|budgets|monthly|budget-vs-actual
//       ← flat rows for Prism

import { cors } from './_lib/http.js';
import { backend } from './_lib/store.js';
import { loadData } from './data.js';
import { budgetVsActual, cashProjection, computeSummary, datasets, DATASET_NAMES, sprintCost, todayISO } from '../src/lib/finance.js';

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_MONTH = /^\d{4}-\d{2}$/;

export default async function handler(req, res) {
  if (cors(req, res)) return;
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });

  const q = req.query || Object.fromEntries(new URL(req.url, 'http://x').searchParams);
  const view = q.view || 'summary';
  const asOf = ISO_DAY.test(q.asOf || '') ? q.asOf : todayISO();
  const project = q.project && q.project !== 'All' ? q.project : undefined;

  try {
    const data = await loadData();
    const meta = { backend, demo: Boolean(data.demo), updatedAt: data.updatedAt };
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=120');

    switch (view) {
      case 'summary':
        return res.status(200).json({ ...meta, ...computeSummary(data, { asOf, project }) });

      case 'projection':
        return res.status(200).json({ ...meta, rows: cashProjection(data, { asOf, months: Math.min(36, Number(q.months) || 12) }) });

      case 'budget-vs-actual': {
        const from = ISO_MONTH.test(q.from || '') ? q.from : asOf.slice(0, 7);
        const to = ISO_MONTH.test(q.to || '') ? q.to : from;
        const groupBy = ['category', 'project', 'month'].includes(q.groupBy) ? q.groupBy : 'category';
        return res.status(200).json({ ...meta, from, to, groupBy, ...budgetVsActual(data, { from, to, groupBy, project }) });
      }

      case 'sprint-cost': {
        if (!ISO_DAY.test(q.start || '') || !ISO_DAY.test(q.end || '')) {
          return res.status(400).json({ error: 'start and end are required as YYYY-MM-DD' });
        }
        if (q.end < q.start) return res.status(400).json({ error: 'end must be on or after start' });
        return res.status(200).json({ ...meta, ...sprintCost(data, { start: q.start, end: q.end, project, asOf }) });
      }

      case 'dataset': {
        if (!DATASET_NAMES.includes(q.name)) return res.status(400).json({ error: `name must be one of ${DATASET_NAMES.join(', ')}` });
        return res.status(200).json({ ...meta, name: q.name, rows: datasets(data, q.name) });
      }

      default:
        return res.status(400).json({ error: 'Unknown view' });
    }
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
