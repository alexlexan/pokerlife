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
  const digits = s.trim().replace(/[.,]\d{1,2}$/, "").replace(/\D/g, "");
  return digits && digits.length <= 12 ? Number(digits) : null;
}

const GROUPED = /^\d{1,3}(,\d{3})+(\.\d+)?$/;
const SPACE_GROUPED = /^\d{1,3}( \d{3})+$/;
const NUMBERED = /^\s*(\d{1,2})(?:st|nd|rd|th|\.|\)|-?е|-?й)?\s+/i;
const PLACE = /^\s*\d{1,2}(st|nd|rd|th|\.|\)|-?е|-?й)?\s+(?=\$|\d)/i;
/** A pasted list of payouts: one per line (a leading place «1», «2nd», «3.» is dropped), or separated by ; tab $ or a
 *  comma. A comma is a thousands separator only inside a grouped number («182,400»); «182 400» is one number, plain
 *  numbers of 4+ digits split on spaces («5000 3000»); zeros are kept. */
export function splitPaste(text: string): number[] {
  let lines = text.replace(/\u00a0/g, " ").split("\n").filter((l) => l.trim());
  // «1 182 400 / 2 118 300 / …»: every line starts with its own 1-based number → that is the place, strip it
  if (lines.length >= 2 && lines.every((l, k) => Number(NUMBERED.exec(l)?.[1]) === k + 1)) lines = lines.map((l) => l.replace(NUMBERED, ""));
  return lines
    .map((line) => (SPACE_GROUPED.test(line.trim()) ? line : line.replace(PLACE, "")))
    .join("\n")
    .split(/[\n;\t$]+/)
    .flatMap((chunk) => {
      const c = chunk.trim();
      if (GROUPED.test(c.replace(/\s/g, ""))) return [chunk];
      if (!SPACE_GROUPED.test(c) && /^\d{4,}( \d{4,})+$/.test(c)) return c.split(" ");
      return chunk.split(",");
    })
    .map(parseAmount)
    .filter((n): n is number => n !== null);
}

export interface IcmRowView { index: number; name: string; stack: number; share: number; icm: number; chop: number; diff: number }
/** `leader` is a row index; `ignored` and `rising` are payout indexes (0 = first place). */
export type IcmView =
  | { error: "need-players"; pool: number; rising: number[] }
  | { rows: IcmRowView[]; chips: number; pool: number; leader: number; ignored: number[]; rising: number[] };

/** Payout indexes that pay more than the last non-zero payout above them. */
const risingOf = (pays: number[]) =>
  pays.map((v, k) => (k > 0 && v > (pays.slice(0, k).reverse().find((x) => x > 0) ?? Infinity) ? k : -1)).filter((k) => k >= 0);

/** Without two stacks there is no table, but the payouts panel still shows its pool (all places) and warnings. */
export function icmView(s: IcmState): IcmView {
  const active = s.players
    .map((pl, index) => ({ index, name: pl.name, stack: parseAmount(pl.stack) ?? 0 }))
    .filter((x) => x.stack > 0);
  const pays = s.payouts.map((x) => parseAmount(x) ?? 0);
  if (active.length < 2) return { error: "need-players", pool: pays.reduce((a, b) => a + b, 0), rising: risingOf(pays) };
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
    rising: risingOf(pays),
  };
}
