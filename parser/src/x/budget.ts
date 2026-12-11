// parser/src/x/budget.ts — how much the X reader may still spend.
//
// Spend is counted in units of one post read ($0.005 on the pay-per-use plan; a user read costs 2 units). The monthly
// budget is spread over the days left in the month, so a quiet day leaves more for the rest of the month and a busy
// day cannot eat it all. Counters are UTC, like X's own billing day.

export const UNIT_USD = 0.005;
/** A user lookup costs $0.010 — two post reads. */
export const USER_UNITS = 2;

export const monthKey = (d: Date) => d.toISOString().slice(0, 7);
export const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export function unitsForUsd(usd: number): number {
  return Math.max(0, Math.floor(usd / UNIT_USD + 1e-9));
}

export interface Usage {
  month: number;
  today: number;
}

/** Units the reader may still spend today: the month's remainder spread evenly over the days left (today included). */
export function allowance(monthlyUnits: number, used: Usage, now: Date): number {
  const leftInMonth = monthlyUnits - used.month;
  if (leftInMonth <= 0) return 0;
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const daysLeft = daysInMonth - now.getUTCDate() + 1;
  const beforeToday = monthlyUnits - (used.month - used.today);
  const todayCap = Math.floor(beforeToday / daysLeft);
  return Math.max(0, Math.min(leftInMonth, todayCap - used.today));
}
