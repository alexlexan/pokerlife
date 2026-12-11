// api/src/lib/learn/hands.ts — hold'em hand evaluator for the learn quiz: best 5 of 7, comparison.
export type Suit = "s" | "h" | "d" | "c";
export interface Card { rank: number; suit: Suit } // rank 2..14 (A = 14)
export type Category =
  | "high_card" | "pair" | "two_pair" | "trips" | "straight" | "flush" | "full_house" | "quads" | "straight_flush";
const ORDER: Category[] = ["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"];

export interface Hand {
  category: Category;
  /** Tie-break ranks, most significant first (a wheel is [5,4,3,2,1]). */
  ranks: number[];
  /** The five cards that make the hand. */
  cards: Card[];
}

const RANKS = "23456789TJQKA";
export function parseCard(s: string): Card {
  const r = RANKS.indexOf(s[0]);
  const suit = s[1] as Suit;
  if (s.length !== 2 || r < 0 || !"shdc".includes(suit)) throw new Error(`bad card ${s}`);
  return { rank: r + 2, suit };
}
export const cardKey = (c: Card) => `${RANKS[c.rank - 2]}${c.suit}`;

function straightHigh(ranksDesc: number[]): number | null {
  const u = [...new Set(ranksDesc)];
  if (u.length !== 5) return null;
  if (u[0] - u[4] === 4) return u[0];
  if (u.join() === "14,5,4,3,2") return 5;
  return null;
}

function rank5(cards: Card[]): Hand {
  const rs = cards.map((c) => c.rank).sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const sh = straightHigh(rs);
  const counts = new Map<number, number>();
  for (const r of rs) counts.set(r, (counts.get(r) ?? 0) + 1);
  // groups sorted by size then rank
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const byGroups = groups.map(([r]) => r);
  const seq = (h: number) => [h, h - 1, h - 2, h - 3, h - 4].map((x) => (x === 1 ? 1 : x));
  if (flush && sh) return { category: "straight_flush", ranks: sh === 5 ? [5, 4, 3, 2, 1] : seq(sh), cards };
  if (groups[0][1] === 4) return { category: "quads", ranks: byGroups, cards };
  if (groups[0][1] === 3 && groups[1][1] === 2) return { category: "full_house", ranks: byGroups, cards };
  if (flush) return { category: "flush", ranks: rs, cards };
  if (sh) return { category: "straight", ranks: sh === 5 ? [5, 4, 3, 2, 1] : seq(sh), cards };
  if (groups[0][1] === 3) return { category: "trips", ranks: byGroups, cards };
  if (groups[0][1] === 2 && groups[1][1] === 2) return { category: "two_pair", ranks: byGroups, cards };
  if (groups[0][1] === 2) return { category: "pair", ranks: byGroups, cards };
  return { category: "high_card", ranks: rs, cards };
}

export function compareHands(a: Hand, b: Hand): number {
  const d = ORDER.indexOf(a.category) - ORDER.indexOf(b.category);
  if (d) return d;
  for (let i = 0; i < Math.max(a.ranks.length, b.ranks.length); i++) {
    const x = (a.ranks[i] ?? 0) - (b.ranks[i] ?? 0);
    if (x) return x;
  }
  return 0;
}

/** Best five of 5–7 cards. */
export function bestHand(cards: Card[]): Hand {
  if (cards.length < 5 || cards.length > 7) throw new Error("bestHand needs 5–7 cards");
  let best: Hand | null = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const h = rank5([cards[a], cards[b], cards[c], cards[d], cards[e]]);
      if (!best || compareHands(h, best) > 0) best = h;
    }
  return best!;
}
