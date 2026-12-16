// web/src/lib/learn/ranges/pick.ts — moving between spots on /learn/tools/ranges: a new hero, stack or situation keeps
// the rest of the spot when a chart exists for it, otherwise lands on the nearest spot that has one. Pure functions
// over a list of charts (the page passes CHARTS; tests pass their own).
import { POSITIONS, STACKS, type Chart, type Position, type Situation, type Spot, type Stack } from "./model";

const idx = (p: Position) => POSITIONS.indexOf(p);
const bySeat = (a: Position, b: Position) => idx(a) - idx(b);
const uniq = (ps: Position[]) => [...new Set(ps)].sort(bySeat);

export const spotOf = (c: Chart): Spot =>
  c.villain ? { stack: c.stack, situation: c.situation, hero: c.hero, villain: c.villain } : { stack: c.stack, situation: c.situation, hero: c.hero };

/** Charts of one stack and situation. */
export const chartsAt = (charts: Chart[], stack: Stack, situation: Situation) => charts.filter((c) => c.stack === stack && c.situation === situation);

/** The hero to keep: the current one if available, else the nearest seat (a tie goes to the later seat). */
export function nearestHero(heroes: Position[], current: Position): Position | undefined {
  if (heroes.includes(current)) return current;
  return uniq(heroes).reduce<Position | undefined>((best, p) => {
    if (!best) return p;
    const d = Math.abs(idx(p) - idx(current)) - Math.abs(idx(best) - idx(current));
    return d <= 0 ? p : best;
  }, undefined);
}

/** The opener for `hero`: the current one if available, else the nearest available seat to it (a tie goes to the
 *  earlier seat); with no current opener (or one that no longer sits before the hero) the latest seat before the hero
 *  — BTN for BB when SB has no chart. */
export function nearestOpener(openers: Position[], hero: Position, current?: Position): Position | undefined {
  const seats = uniq(openers).filter((v) => idx(v) < idx(hero));
  if (!current || idx(current) >= idx(hero)) return seats.at(-1);
  return seats.reduce<Position | undefined>(
    (best, v) => (!best || Math.abs(idx(v) - idx(current)) < Math.abs(idx(best) - idx(current)) ? v : best),
    undefined,
  );
}

/** Of the given charts, the spot nearest to `want` (hero first, then opener), or null when there are none. */
export function closestSpot(charts: Chart[], want: Pick<Spot, "hero" | "villain">): Spot | null {
  const hero = nearestHero(charts.map((c) => c.hero), want.hero);
  if (!hero) return null;
  const mine = charts.filter((c) => c.hero === hero);
  const villain = nearestOpener(mine.flatMap((c) => (c.villain ? [c.villain] : [])), hero, want.villain);
  return spotOf(mine.find((c) => c.villain === villain) ?? mine[0]);
}

/** The spot with `hero` at the same stack and situation, keeping the opener when possible. */
export const withHero = (charts: Chart[], spot: Spot, hero: Position): Spot | null =>
  closestSpot(chartsAt(charts, spot.stack, spot.situation).filter((c) => c.hero === hero), { hero, villain: spot.villain });

export const withStack = (charts: Chart[], spot: Spot, stack: Stack): Spot | null => closestSpot(chartsAt(charts, stack, spot.situation), spot);

/** The same stack when it has charts for `situation`, else the nearest stack that does. */
export function withSituation(charts: Chart[], spot: Spot, situation: Situation): Spot | null {
  const stack = STACKS.filter((s) => chartsAt(charts, s, situation).length > 0).sort(
    (a, b) => Math.abs(a - spot.stack) - Math.abs(b - spot.stack),
  )[0];
  return stack ? closestSpot(chartsAt(charts, stack, situation), spot) : null;
}
