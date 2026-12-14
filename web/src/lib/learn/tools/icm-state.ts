// web/src/lib/learn/tools/icm-state.ts — the ICM screen: players (name, stack as typed) and payouts (as typed).
// icmView derives the table: players with a stack > 0 take part (2..9), they use payouts for places 1..N (missing
// → $0, the bubble), payouts past N are «ignored» (greyed in the UI), payouts that grow down the list are «rising».
import { chipChop, icm } from "./icm";

export interface IcmPlayer { name: string; stack: string }
export interface IcmState { players: IcmPlayer[]; payouts: string[] }
export const MAX_PLAYERS = 9;

const p = (stack: number): IcmPlayer => ({ name: "", stack: String(stack) });
export const PRESETS: Record<"final" | "bubble" | "blank", IcmState> = {
  final: {
    players: [4850000, 3620000, 2975000, 2410000, 1890000, 1540000, 1180000, 905000, 630000].map(p),
    payouts: ["182400", "118300", "84100", "61200", "45300", "34200", "26400", "20800", "16700"],
  },
  bubble: { players: [40000, 30000, 20000, 10000].map(p), payouts: ["5000", "3000", "2000"] },
  blank: { players: [{ name: "", stack: "" }, { name: "", stack: "" }], payouts: ["", "", ""] },
};

/** «182 400», «$182,400» → 182400; whole dollars, anything but digits is a separator. */
export function parseAmount(s: string): number | null {
  const digits = s.replace(/\D/g, "");
  return digits ? Number(digits) : null;
}

/** A pasted list of payouts: one per line, or separated by ; tab $ or «, » (comma + space). */
export function splitPaste(text: string): number[] {
  return text
    .split(/[\n;\t$]+|,\s+/)
    .map(parseAmount)
    .filter((n): n is number => n !== null && n > 0);
}

export interface IcmRowView { index: number; name: string; stack: number; share: number; icm: number; chop: number; diff: number }
export type IcmView =
  | { error: "need-players" }
  | { rows: IcmRowView[]; chips: number; pool: number; leader: number; ignored: number[]; rising: number[] };

export function icmView(s: IcmState): IcmView {
  const active = s.players
    .map((pl, index) => ({ index, name: pl.name, stack: parseAmount(pl.stack) ?? 0 }))
    .filter((x) => x.stack > 0);
  if (active.length < 2) return { error: "need-players" };
  const pays = s.payouts.map((x) => parseAmount(x) ?? 0);
  const n = active.length;
  const used = Array.from({ length: n }, (_, k) => pays[k] ?? 0);
  const stacks = active.map((x) => x.stack);
  const values = icm(stacks, used);
  const chop = chipChop(stacks, used);
  const chips = stacks.reduce((a, b) => a + b, 0);
  const leader = stacks.indexOf(Math.max(...stacks));
  return {
    rows: active.map((x, k) => ({ ...x, share: x.stack / chips, icm: values[k], chop: chop[k], diff: values[k] - chop[k] })),
    chips,
    pool: used.reduce((a, b) => a + b, 0),
    leader,
    ignored: pays.map((v, k) => (k >= n && v > 0 ? k : -1)).filter((k) => k >= 0),
    rising: pays.map((v, k) => (k > 0 && v > pays[k - 1] ? k : -1)).filter((k) => k >= 0),
  };
}
