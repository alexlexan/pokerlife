// api/src/lib/learn/razz.ts — razz (A-5 lowball): the five lowest distinct ranks of seven cards; the ace is 1,
// straights and flushes don't count. The quiz pool never deals a hand with fewer than five distinct ranks.
import type { Card } from "./hands";

export interface LowHand {
  /** High to low, ace = 1: 8-6-4-3-2 is [8,6,4,3,2]. */
  ranks: number[];
  /** The five cards in the same order. */
  cards: Card[];
}
export const lowRank = (c: Card) => (c.rank === 14 ? 1 : c.rank);

export function razzBest(cards: Card[]): LowHand {
  const byRank = new Map<number, Card>();
  for (const c of [...cards].sort((a, b) => lowRank(a) - lowRank(b))) if (!byRank.has(lowRank(c))) byRank.set(lowRank(c), c);
  if (byRank.size < 5) throw new Error("razzBest: fewer than five distinct ranks");
  const five = [...byRank.entries()].slice(0, 5).reverse();
  return { ranks: five.map(([r]) => r), cards: five.map(([, c]) => c) };
}

/** > 0 when `a` is the better (lower) hand. */
export function compareLow(a: LowHand, b: LowHand): number {
  for (let i = 0; i < 5; i++) if (a.ranks[i] !== b.ranks[i]) return b.ranks[i] - a.ranks[i];
  return 0;
}

/** Eight or better: five cards of distinct ranks, none above 8 (ace = 1), high to low; null when they don't qualify. */
export function lowFive(five: Card[]): LowHand | null {
  const sorted = [...five].sort((a, b) => lowRank(b) - lowRank(a));
  const ranks = sorted.map(lowRank);
  if (ranks[0] > 8 || new Set(ranks).size !== 5) return null;
  return { ranks, cards: sorted };
}
