// "What if" runway: how a new monthly cost or a one-time inflow moves the date cash runs out.
//
// It starts from the same cash and net burn as the Overview, so with no changes it returns
// exactly the runway shown there. Months are whole calendar steps; the last month is pro-rated.

const MAX_MONTHS = 120;

/** Monthly cash cost of an open role, from its pay text. Revenue-share roles cost no cash. */
export function roleMonthlyCost(pay = '') {
  if (/revenue share/i.test(pay)) return 0;
  const nums = [...pay.matchAll(/\$\s?(\d+(?:\.\d+)?)\s*(k)?/gi)].map(m => Number(m[1]) * (m[2] ? 1000 : 1));
  if (!nums.length) return 0;
  const annual = nums.reduce((a, n) => a + n, 0) / nums.length;
  return Math.round(annual / 12);
}

/**
 * Months until cash reaches $0, or null if it never does within ten years.
 * @param {{ cash: number, netBurn: number, extraMonthly?: number, startIn?: number, oneOff?: number, oneOffIn?: number }} s
 *   startIn and oneOffIn count months from now: 0 is this month.
 */
export function scenarioRunway({ cash, netBurn, extraMonthly = 0, startIn = 0, oneOff = 0, oneOffIn = 0 }) {
  let left = Math.max(0, cash);
  for (let m = 0; m < MAX_MONTHS; m++) {
    if (oneOff && m === oneOffIn) left += oneOff;
    const burn = netBurn + (m >= startIn ? extraMonthly : 0);
    if (burn <= 0) {
      // Cash grows this month; it can only run out later if a cost starts later.
      if (extraMonthly <= 0 || m >= startIn) return null;
      left -= burn;
      continue;
    }
    if (left < burn) return Math.round((m + left / burn) * 100) / 100;
    left -= burn;
  }
  return null;
}
