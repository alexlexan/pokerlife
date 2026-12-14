// web/src/lib/learn/tools/eval.ts — fast 5–7 card poker hand values for the equity calculator (runs in a worker,
// millions of times): one pass for rank counts and per-suit rank masks into reused typed arrays. It still allocates
// a few tiny short-lived arrays per call (trips/pairs lists, the ranks handed to pack) — cheap for a young-gen GC.
// value = category·16^5 + up to five ranks (0..12, 2..A) as base-16 digits; bigger wins, equal splits.
import type { Game } from "./games";

export const CATEGORY = { high: 0, pair: 1, two_pair: 2, trips: 3, straight: 4, flush: 5, full_house: 6, quads: 7, straight_flush: 8 } as const;
/** Category index → key in messages `learn.hand`. */
export const CATEGORY_KEYS = ["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"] as const;
const B5 = 16 ** 5;
export const categoryOf = (value: number) => Math.floor(value / B5);

function pack(cat: number, ranks: number[]): number {
  let v = cat;
  for (let i = 0; i < 5; i++) v = v * 16 + (ranks[i] ?? 0);
  return v;
}
const WHEEL = (1 << 12) | 0b1111;
function straightHigh(mask: number): number {
  for (let h = 12; h >= 4; h--) if (((mask >> (h - 4)) & 31) === 31) return h;
  return (mask & WHEEL) === WHEEL ? 3 : -1;
}
function top(mask: number, n: number): number[] {
  const out: number[] = [];
  for (let r = 12; r >= 0 && out.length < n; r--) if ((mask >> r) & 1) out.push(r);
  return out;
}
const bits = (m: number) => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};

const counts = new Int8Array(13);
const suits = new Int32Array(4);

/** Value of the best five of 5–7 cards (indexes 0..51). */
export function evaluate(cards: ArrayLike<number>): number {
  counts.fill(0);
  suits.fill(0);
  let mask = 0;
  for (let i = 0; i < cards.length; i++) {
    const r = cards[i] >> 2;
    counts[r]++;
    suits[cards[i] & 3] |= 1 << r;
    mask |= 1 << r;
  }
  let flush = -1;
  for (let s = 0; s < 4; s++)
    if (bits(suits[s]) >= 5) {
      const sh = straightHigh(suits[s]);
      if (sh >= 0) return pack(CATEGORY.straight_flush, [sh]);
      flush = pack(CATEGORY.flush, top(suits[s], 5));
    }
  let quad = -1;
  const trips: number[] = [];
  const pairs: number[] = [];
  for (let r = 12; r >= 0; r--) {
    if (counts[r] === 4) quad = r;
    else if (counts[r] === 3) trips.push(r);
    else if (counts[r] === 2) pairs.push(r);
  }
  if (quad >= 0) return pack(CATEGORY.quads, [quad, ...top(mask & ~(1 << quad), 1)]);
  if (trips.length && (trips.length > 1 || pairs.length)) {
    const pair = Math.max(trips[1] ?? -1, pairs[0] ?? -1);
    return pack(CATEGORY.full_house, [trips[0], pair]);
  }
  if (flush >= 0) return flush;
  const sh = straightHigh(mask);
  if (sh >= 0) return pack(CATEGORY.straight, [sh]);
  if (trips.length) return pack(CATEGORY.trips, [trips[0], ...top(mask & ~(1 << trips[0]), 2)]);
  if (pairs.length >= 2) {
    const [a, b] = pairs;
    return pack(CATEGORY.two_pair, [a, b, ...top(mask & ~(1 << a) & ~(1 << b), 1)]);
  }
  if (pairs.length) return pack(CATEGORY.pair, [pairs[0], ...top(mask & ~(1 << pairs[0]), 3)]);
  return pack(CATEGORY.high, top(mask, 5));
}

const five = new Int32Array(5);
const seven = new Int32Array(7);

/** A hand's value on a full board: holdem — best of 7; Omaha — best of «2 from the hand + 3 from the board». */
export function handValue(game: Game, hole: ArrayLike<number>, board: ArrayLike<number>): number {
  if (game === "nlh") {
    for (let i = 0; i < hole.length; i++) seven[i] = hole[i];
    for (let i = 0; i < board.length; i++) seven[hole.length + i] = board[i];
    return evaluate(seven.subarray(0, hole.length + board.length));
  }
  let best = -1;
  for (let a = 0; a < hole.length; a++)
    for (let b = a + 1; b < hole.length; b++)
      for (let c = 0; c < board.length; c++)
        for (let d = c + 1; d < board.length; d++)
          for (let e = d + 1; e < board.length; e++) {
            five[0] = hole[a]; five[1] = hole[b]; five[2] = board[c]; five[3] = board[d]; five[4] = board[e];
            const v = evaluate(five);
            if (v > best) best = v;
          }
  return best;
}
