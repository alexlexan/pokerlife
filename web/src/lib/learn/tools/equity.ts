// web/src/lib/learn/tools/equity.ts — equity of 2–9 hands: exact over every board completion when that is cheap
// (planMode), otherwise Monte-Carlo in batches (the worker loops equitySample and posts toResult after each batch).
// equity = wins + tie shares (a pot split k ways gives each 1/k).
import { HOLE, SEATS, evalWeight, type Game } from "./games";
import { handValue } from "./eval";
import type { Rng } from "./rng";

export const EXACT_LIMIT = 3_000_000;
export type Mode = "exact" | "sim";
export interface Tally { total: number; win: Float64Array; tie: Float64Array; share: Float64Array }
export interface EquityRow { win: number; tie: number; equity: number }
export interface EquityResult { mode: Mode; samples: number; rows: EquityRow[] }

export const newTally = (n: number): Tally => ({ total: 0, win: new Float64Array(n), tie: new Float64Array(n), share: new Float64Array(n) });

function choose(n: number, k: number): number {
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return Math.round(r);
}

/** Exact if boards × hands × 5-card evaluations per hand stays under EXACT_LIMIT. */
export function planMode(game: Game, handCount: number, boardCount: number): Mode {
  const used = handCount * HOLE[game] + boardCount;
  const boards = choose(52 - used, 5 - boardCount);
  return boards * handCount * evalWeight(game) <= EXACT_LIMIT ? "exact" : "sim";
}

/** Measured cost per hand per board in batch units (a 7-card holdem pass costs about 1.4 Omaha-sized units). */
const BATCH_WEIGHT: Record<Game, number> = { nlh: 1.4, plo4: 60, plo5: 100 };
/** Simulation batch size: ~0.2 s of work per batch (measured on nlh×2, nlh×9, plo4×9, plo5×9), so the worker can react to a newer job. */
export const simBatch = (game: Game, handCount: number) => Math.max(500, Math.floor(1_500_000 / (handCount * BATCH_WEIGHT[game])));

const values = new Float64Array(SEATS);
function score(game: Game, hands: number[][], board: ArrayLike<number>, t: Tally) {
  let best = -1, winners = 0;
  for (let i = 0; i < hands.length; i++) {
    const v = handValue(game, hands[i], board);
    values[i] = v;
    if (v > best) { best = v; winners = 1; } else if (v === best) winners++;
  }
  for (let i = 0; i < hands.length; i++)
    if (values[i] === best) {
      t.share[i] += 1 / winners;
      if (winners === 1) t.win[i]++;
      else t.tie[i]++;
    }
  t.total++;
}

function restOf(hands: number[][], board: number[]): number[] {
  const used = new Set([...hands.flat(), ...board]);
  return Array.from({ length: 52 }, (_, i) => i).filter((i) => !used.has(i));
}

export function equityExact(game: Game, hands: number[][], board: number[]): EquityResult {
  const t = newTally(hands.length);
  const rest = restOf(hands, board);
  const full = new Int32Array(5);
  board.forEach((c, i) => (full[i] = c));
  const need = 5 - board.length;
  const walk = (from: number, k: number) => {
    if (k === need) return score(game, hands, full, t);
    for (let i = from; i < rest.length; i++) {
      full[board.length + k] = rest[i];
      walk(i + 1, k + 1);
    }
  };
  walk(0, 0);
  return toResult(t, "exact");
}

/** Adds `count` random board completions to the tally. */
export function equitySample(game: Game, hands: number[][], board: number[], count: number, rnd: Rng, t: Tally): void {
  const rest = restOf(hands, board);
  const full = new Int32Array(5);
  board.forEach((c, i) => (full[i] = c));
  const need = 5 - board.length;
  for (let n = 0; n < count; n++) {
    for (let k = 0; k < need; k++) {
      const j = k + Math.floor(rnd() * (rest.length - k));
      const tmp = rest[k];
      rest[k] = rest[j];
      rest[j] = tmp;
      full[board.length + k] = rest[k];
    }
    score(game, hands, full, t);
  }
}

export function toResult(t: Tally, mode: Mode): EquityResult {
  const n = t.total || 1;
  return {
    mode,
    samples: t.total,
    rows: Array.from(t.share, (_, i) => ({ win: t.win[i] / n, tie: t.tie[i] / n, equity: t.share[i] / n })),
  };
}

/** Largest standard error of an equity in a simulation (0 for exact). */
export function maxStdErr(r: EquityResult): number {
  if (r.mode === "exact" || !r.samples) return 0;
  return Math.max(...r.rows.map((x) => Math.sqrt((x.equity * (1 - x.equity)) / r.samples)));
}
