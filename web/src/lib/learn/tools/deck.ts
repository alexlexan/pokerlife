// web/src/lib/learn/tools/deck.ts — card codes ("As", "Td") ↔ indexes 0..51 (rank*4 + suit; 2..A = 0..12, s h d c).
export const RANKS = "23456789TJQKA";
export const SUITS = "shdc";
export const DECK: readonly string[] = Array.from({ length: 52 }, (_, i) => RANKS[i >> 2] + SUITS[i & 3]);
const INDEX = new Map(DECK.map((c, i) => [c, i]));

export const isCode = (s: string) => INDEX.has(s);
export function indexOf(code: string): number {
  const i = INDEX.get(code);
  if (i === undefined) throw new Error(`bad card code ${code}`);
  return i;
}
export const codeOf = (i: number) => DECK[i];
