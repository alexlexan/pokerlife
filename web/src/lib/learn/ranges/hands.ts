// web/src/lib/learn/ranges/hands.ts — the 169 starting hands of a 13×13 range chart: row/col 0 = A … 12 = 2,
// pairs on the diagonal, suited above it («AKs» at row 0, col 1), offsuit below («AKo» at row 1, col 0).
export const RANKS = "AKQJT98765432";
export type Hand = string;

export function handAt(row: number, col: number): Hand {
  if (row === col) return RANKS[row] + RANKS[col];
  return row < col ? `${RANKS[row]}${RANKS[col]}s` : `${RANKS[col]}${RANKS[row]}o`;
}

export const HANDS: readonly Hand[] = Array.from({ length: 169 }, (_, k) => handAt(Math.floor(k / 13), k % 13));
const SET = new Set(HANDS);
export const isHand = (h: string): h is Hand => SET.has(h);

/** Card combinations of a hand: a pair 6, suited 4, offsuit 12. */
export const combos = (h: Hand): number => (h.length === 2 ? 6 : h[2] === "s" ? 4 : 12);
