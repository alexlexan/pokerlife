// api/src/lib/learn/stud.ts — seven-card stud, who acts first (our seven-card-stud page): on third street the lowest
// door card brings in (the ace is high; equal ranks — clubs < diamonds < hearts < spades); from fourth street the
// best open hand acts first: quads > trips > two pair > pair > high card, then the ranks; 2–4 open cards make no
// straight or flush.
import type { Card } from "./hands";

export type UpCategory = "high_card" | "pair" | "two_pair" | "trips" | "quads";
const ORDER: UpCategory[] = ["high_card", "pair", "two_pair", "trips", "quads"];

export interface UpHand {
  category: UpCategory;
  /** Ranks by group: the made ranks first (bigger group, then higher), then kickers high to low. */
  groups: number[];
  /** The open cards in the same order. */
  cards: Card[];
}

export function upHand(cards: Card[]): UpHand {
  const byRank = new Map<number, Card[]>();
  for (const c of cards) byRank.set(c.rank, [...(byRank.get(c.rank) ?? []), c]);
  const groups = [...byRank.entries()].sort((a, b) => b[1].length - a[1].length || b[0] - a[0]);
  const [first = 0, second = 0] = groups.map(([, cs]) => cs.length);
  const category: UpCategory =
    first === 4 ? "quads" : first === 3 ? "trips" : first === 2 && second === 2 ? "two_pair" : first === 2 ? "pair" : "high_card";
  return { category, groups: groups.map(([r]) => r), cards: groups.flatMap(([, cs]) => cs) };
}

/** > 0 when `a` is the stronger open hand. */
export function compareUp(a: UpHand, b: UpHand): number {
  const d = ORDER.indexOf(a.category) - ORDER.indexOf(b.category);
  if (d) return d;
  for (let i = 0; i < Math.max(a.groups.length, b.groups.length); i++) {
    const x = a.groups[i] ?? 0, y = b.groups[i] ?? 0;
    if (x !== y) return x - y;
  }
  return 0;
}

const SUIT_ORDER = "cdhs";
/** > 0 when door card `a` brings in before `b`: the lower rank (ace high), then the lower suit. */
export const compareBringIn = (a: Card, b: Card): number =>
  b.rank - a.rank || SUIT_ORDER.indexOf(b.suit) - SUIT_ORDER.indexOf(a.suit);
