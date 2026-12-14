// api/src/lib/learn/hands.ts — hold'em hand evaluator for the learn quiz: best 5 of 7, comparison. Short deck runs on
// the same code with its own rules (SHORT_DECK_RULES); every function defaults to hold'em.
export type Suit = "s" | "h" | "d" | "c";
export interface Card { rank: number; suit: Suit } // rank 2..14 (A = 14)
export type Category =
  | "high_card" | "pair" | "two_pair" | "trips" | "straight" | "flush" | "full_house" | "quads" | "straight_flush";
const ORDER: Category[] = ["high_card", "pair", "two_pair", "trips", "straight", "flush", "full_house", "quads", "straight_flush"];

/** What differs between hold'em and short deck: the category order and the lowest straight (ace first). */
export interface HandRules { order: readonly Category[]; lowStraight: readonly number[] }
export const HOLDEM_RULES: HandRules = { order: ORDER, lowStraight: [14, 5, 4, 3, 2] };
/** Short deck (36 cards, 6–A): flush above full house, A-6-7-8-9 the lowest straight; straight stays above trips. */
export const SHORT_DECK_RULES: HandRules = {
  order: ["high_card", "pair", "two_pair", "trips", "straight", "full_house", "flush", "quads", "straight_flush"],
  lowStraight: [14, 9, 8, 7, 6],
};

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

function straightHigh(ranksDesc: number[], low: readonly number[]): number | null {
  const u = [...new Set(ranksDesc)];
  if (u.length !== 5) return null;
  if (u[0] - u[4] === 4) return u[0];
  if (u.join() === low.join()) return low[1];
  return null;
}

function rank5(cards: Card[], rules: HandRules = HOLDEM_RULES): Hand {
  const rs = cards.map((c) => c.rank).sort((a, b) => b - a);
  const flush = cards.every((c) => c.suit === cards[0].suit);
  const sh = straightHigh(rs, rules.lowStraight);
  const counts = new Map<number, number>();
  for (const r of rs) counts.set(r, (counts.get(r) ?? 0) + 1);
  // groups sorted by size then rank
  const groups = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const byGroups = groups.map(([r]) => r);
  const seq = (h: number) => [h, h - 1, h - 2, h - 3, h - 4];
  // the lowest straight plays its ace as 1: [5,4,3,2,1] in hold'em, [9,8,7,6,1] in short deck
  const straightRanks = (h: number) => (h === rules.lowStraight[1] && rs[0] === 14 ? [...rules.lowStraight.slice(1), 1] : seq(h));
  if (flush && sh) return { category: "straight_flush", ranks: straightRanks(sh), cards };
  if (groups[0][1] === 4) return { category: "quads", ranks: byGroups, cards };
  if (groups[0][1] === 3 && groups[1][1] === 2) return { category: "full_house", ranks: byGroups, cards };
  if (flush) return { category: "flush", ranks: rs, cards };
  if (sh) return { category: "straight", ranks: straightRanks(sh), cards };
  if (groups[0][1] === 3) return { category: "trips", ranks: byGroups, cards };
  if (groups[0][1] === 2 && groups[1][1] === 2) return { category: "two_pair", ranks: byGroups, cards };
  if (groups[0][1] === 2) return { category: "pair", ranks: byGroups, cards };
  return { category: "high_card", ranks: rs, cards };
}

export function compareHands(a: Hand, b: Hand, rules: HandRules = HOLDEM_RULES): number {
  const d = rules.order.indexOf(a.category) - rules.order.indexOf(b.category);
  if (d) return d;
  for (let i = 0; i < Math.max(a.ranks.length, b.ranks.length); i++) {
    const x = (a.ranks[i] ?? 0) - (b.ranks[i] ?? 0);
    if (x) return x;
  }
  return 0;
}

/** Best five of 5–7 cards. */
export function bestHand(cards: Card[], rules: HandRules = HOLDEM_RULES): Hand {
  if (cards.length < 5 || cards.length > 7) throw new Error("bestHand needs 5–7 cards");
  let best: Hand | null = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++)
    for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const h = rank5([cards[a], cards[b], cards[c], cards[d], cards[e]], rules);
      if (!best || compareHands(h, best, rules) > 0) best = h;
    }
  return best!;
}

/** The label shown to players: an ace-high straight flush is a royal flush. */
export type DisplayCategory = Category | "royal_flush";
export const displayCategory = (h: Hand): DisplayCategory =>
  h.category === "straight_flush" && h.ranks[0] === 14 ? "royal_flush" : h.category;

/** Which part of two same-category hands decided it. */
export type DecidingPart =
  | "pair" | "top_pair" | "second_pair" | "trips" | "fh_trips" | "fh_pair" | "quads" | "top" | "card" | "kicker";

/** Why one hand beat another (or why they tie) — a structured reason the web turns into a sentence. */
export type WinReason =
  | { kind: "category"; win: DisplayCategory; lose: DisplayCategory }
  | { kind: "rank"; category: DisplayCategory; part: DecidingPart; win: string; lose: string; pos: number; shared: number }
  | { kind: "board"; category: DisplayCategory }
  /** Equal hands; "low" is razz (quiz-games.ts), whose lows have no hold'em category. */
  | { kind: "same"; category: DisplayCategory | "low"; shared: number };

/** Rank as players read it: A K Q J 10 9 … 2 (a wheel's low ace is "A" too). */
export const rankLabel = (r: number) => (r === 14 || r === 1 ? "A" : r === 13 ? "K" : r === 12 ? "Q" : r === 11 ? "J" : String(r));

function decidingPart(c: Category, i: number): DecidingPart {
  switch (c) {
    case "pair": return i === 0 ? "pair" : "kicker";
    case "two_pair": return i === 0 ? "top_pair" : i === 1 ? "second_pair" : "kicker";
    case "trips": return i === 0 ? "trips" : "kicker";
    case "full_house": return i === 0 ? "fh_trips" : "fh_pair";
    case "quads": return i === 0 ? "quads" : "kicker";
    case "flush": return i === 0 ? "top" : "card";
    case "high_card": return i === 0 ? "top" : "kicker";
    default: return "top"; // straight, straight flush: only the top card differs
  }
}

/**
 * The reason `win` beats `lose` (win must be strictly better). `shared`: how many players hold the winner's category
 * (2 or 3 at a three-way showdown), so the sentence can say «у обоих» or «у всех троих».
 */
export function explainWin(win: Hand, lose: Hand, shared = 2): WinReason {
  const wc = displayCategory(win), lc = displayCategory(lose);
  if (wc !== lc) return { kind: "category", win: wc, lose: lc };
  const i = win.ranks.findIndex((r, k) => r !== lose.ranks[k]);
  if (i < 0) throw new Error("explainWin: equal hands");
  return { kind: "rank", category: wc, part: decidingPart(win.category, i), win: rankLabel(win.ranks[i]), lose: rankLabel(lose.ranks[i]), pos: i + 1, shared };
}

/** The reason for a tie: the board itself is everyone's best hand, or the `shared` tied players hold equal fives. */
export function explainTie(tied: Hand, board: Card[], shared = 2, rules: HandRules = HOLDEM_RULES): WinReason {
  const category = displayCategory(tied);
  return compareHands(bestHand(board, rules), tied, rules) === 0 ? { kind: "board", category } : { kind: "same", category, shared };
}

/**
 * The five cards in the order players read them: by rank group (the pair or set first, then the kickers), so a pair
 * of eights is 8 8 K J 9 and a full house 8 8 8 K K; a straight follows its ranks, so a wheel reads 5 4 3 2 A.
 */
export function readingOrder(h: Hand): Card[] {
  const left = [...h.cards];
  return h.ranks.flatMap((r) => {
    const rank = r === 1 ? 14 : r;
    const out: Card[] = [];
    for (let i = left.length - 1; i >= 0; i--) if (left[i].rank === rank) out.unshift(...left.splice(i, 1));
    return out;
  });
}
