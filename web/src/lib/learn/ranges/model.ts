// web/src/lib/learn/ranges/model.ts — a preflop range chart: for every hand the shares of each action (0..100, sum 100),
// plus optional layers «против любителя» / «против сильного рега» that override some hands. A hand missing from a
// chart folds. Spec: docs/superpowers/specs/2026-12-15-preflop-ranges-design.md.
import { HANDS, combos, type Hand } from "./hands";

export const POSITIONS = ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN", "SB", "BB"] as const;
export type Position = (typeof POSITIONS)[number];
export const STACKS = [100, 40, 25, 15] as const;
export type Stack = (typeof STACKS)[number];
export const SITUATIONS = ["open", "vsOpen"] as const;
export type Situation = (typeof SITUATIONS)[number];
/** Most aggressive first: the order of the stripes in a cell, of the tiles and of tie-breaks. */
export const ACTIONS = ["allin", "raise", "call", "limp", "fold"] as const;
export type Action = (typeof ACTIONS)[number];
export const OPPONENTS = ["default", "fish", "reg"] as const;
export type Opponent = (typeof OPPONENTS)[number];

export type Mix = Partial<Record<Action, number>>;
export type Spot = { stack: Stack; situation: Situation; hero: Position; villain?: Position };
export type Chart = Spot & {
  hands: Partial<Record<Hand, Mix>>;
  vsFish?: Partial<Record<Hand, Mix>>;
  vsReg?: Partial<Record<Hand, Mix>>;
  source: "spr" | "gto" | "pokerlife";
  /** Open size in bb when it is not 2 (GTO Wizard opens 2.1–2.5, SB 3.5). */
  raiseTo?: number;
  /** A GTO chart narrowed and simplified by us for amateurs (rules in content/learn/ranges/amateur.json). */
  amateur?: boolean;
  /** The stack the source chart was computed for, when it is shown under another one (a 30bb chart at 25 and 40bb). */
  calcStack?: number;
};

const FOLD: Mix = { fold: 100 };
const layer = (c: Chart, opp: Opponent) => (opp === "fish" ? c.vsFish : opp === "reg" ? c.vsReg : undefined);

export const mixOf = (c: Chart, hand: Hand, opp: Opponent = "default"): Mix => layer(c, opp)?.[hand] ?? c.hands[hand] ?? FOLD;

export function mainAction(mix: Mix): Action {
  let best: Action = "fold";
  let share = 0;
  for (const a of ACTIONS) if ((mix[a] ?? 0) > share) [best, share] = [a, mix[a] ?? 0];
  return best;
}

/** Combos per action over all 169 hands (1326 in all); `simple` gives each hand wholly to its main action. */
export function totals(c: Chart, opp: Opponent = "default", simple = false): Record<Action, number> {
  const out = Object.fromEntries(ACTIONS.map((a) => [a, 0])) as Record<Action, number>;
  for (const h of HANDS) {
    const mix = mixOf(c, h, opp);
    if (simple) out[mainAction(mix)] += combos(h);
    else for (const a of ACTIONS) out[a] += (combos(h) * (mix[a] ?? 0)) / 100;
  }
  return out;
}

export const hasLayer = (c: Chart, opp: Opponent) => opp === "default" || (!!layer(c, opp) && Object.keys(layer(c, opp)!).length > 0);

/** Known actions only, each share 0..100, sum exactly 100. */
export function isMix(m: Record<string, number>): boolean {
  const keys = Object.keys(m);
  if (!keys.length || keys.some((k) => !(ACTIONS as readonly string[]).includes(k))) return false;
  if (Object.values(m).some((v) => typeof v !== "number" || v < 0 || v > 100)) return false;
  return Math.abs(Object.values(m).reduce((a, b) => a + b, 0) - 100) < 1e-9;
}
