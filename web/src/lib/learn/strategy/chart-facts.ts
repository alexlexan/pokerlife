// web/src/lib/learn/strategy/chart-facts.ts — numbers the strategy articles quote, taken from the same charts the
// /learn/tools/ranges page shows (CHARTS = charts.json, default opponent), so an article can't disagree with them.
import { findChart } from "@/lib/learn/ranges/charts";
import { totals, type Position, type Stack } from "@/lib/learn/ranges/model";

const ALL = 1326;

function openChart(stack: Stack, hero: Position) {
  const c = findChart({ stack, situation: "open", hero });
  if (!c) throw new Error(`no chart: open ${stack}bb ${hero}`);
  return c;
}

/** Share of all 1326 combos opened (raise + all-in), whole percent. Throws for charts with limps (SB at 100bb). */
export function openShare(stack: Stack, hero: Position): number {
  const t = totals(openChart(stack, hero));
  if (t.limp > 0) throw new Error(`open ${stack}bb ${hero}: chart has limps, no single open share`);
  return Math.round(((t.raise + t.allin) / ALL) * 100);
}

/** Open size in bb (charts without raiseTo open 2bb). */
export const raiseTo = (stack: Stack, hero: Position): number => openChart(stack, hero).raiseTo ?? 2;
