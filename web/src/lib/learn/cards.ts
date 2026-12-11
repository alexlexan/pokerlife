// web/src/lib/learn/cards.ts — card codes ("Ah", "xx") and inline rich text ({Ah}, **bold**, [a](/b)).
import type { Block, CardSpec } from "@/content/learn/types";

export type SuitName = "spades" | "hearts" | "diamonds" | "clubs";
const SUITS: Record<string, SuitName> = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
export const SUIT_GLYPH: Record<SuitName, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
export const isRed = (suit: SuitName) => suit === "hearts" || suit === "diamonds";

export function parseCardCode(code: string): { rank: string; suit: SuitName; down: boolean } {
  if (code === "xx") return { rank: "", suit: "spades", down: true };
  const m = /^([2-9TJQKA])([shdc])$/.exec(code);
  if (!m) throw new Error(`bad card code ${code}`);
  return { rank: m[1] === "T" ? "10" : m[1], suit: SUITS[m[2]], down: false };
}

export const specCode = (s: CardSpec) => (typeof s === "string" ? s : s.c);
export const specState = (s: CardSpec) => (typeof s === "string" ? "normal" : s.state);

export type RichPart = { k: "text" | "bold" | "card"; v: string } | { k: "link"; v: string; href: string };
const RX = /\{([2-9TJQKA][shdc])\}|\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
export function splitRich(s: string): RichPart[] {
  const out: RichPart[] = [];
  let last = 0;
  for (const m of s.matchAll(RX)) {
    if (m.index! > last) out.push({ k: "text", v: s.slice(last, m.index) });
    if (m[1]) out.push({ k: "card", v: m[1] });
    else if (m[2]) out.push({ k: "bold", v: m[2] });
    else out.push({ k: "link", v: m[3], href: m[4] });
    last = m.index! + m[0].length;
  }
  if (last < s.length) out.push({ k: "text", v: s.slice(last) });
  return out;
}

/** Rich text as plain text (JSON-LD, meta): markup dropped, {Ah} → "A♥". */
export function richToPlain(s: string): string {
  return splitRich(s)
    .map((p) => {
      if (p.k !== "card") return p.v;
      const c = parseCardCode(p.v);
      return c.rank + SUIT_GLYPH[c.suit];
    })
    .join("");
}

/** Face-up cards a block shows (for the no-duplicate check). Inline {Ah} in text is not counted. */
export function cardCodesOf(b: Block): string[] {
  const list: CardSpec[] =
    b.t === "cards" ? b.cards
    : b.t === "pokerTable" ? [...b.board, ...(b.board2 ?? []), ...b.seats.flatMap((s) => s.cards)]
    : b.t === "versus" ? [...b.board, ...b.sides.flatMap((s) => s.cards)]
    : [];
  return list.map(specCode).filter((c) => c !== "xx");
}
