// web/src/content/learn/content.test.ts — every page: valid cards, no face-up card twice in one block, RU/EN parity.
import { describe, it, expect } from "vitest";
import { PAGE_SLUGS, loadPage } from "./registry";
import { cardCodesOf, parseCardCode, specCode } from "@/lib/learn/cards";
import type { Block, LearnPage } from "./types";

// Keys whose string values must match across locales; every other string is text and is blanked before comparing.
const KEEP = ["t", "c", "state", "id", "tone", "size", "marker", "pos"];
const CARD = /^[2-9TJQKAx][shdcx]$/;
// `subtitle` is dropped: the RU game page shows the English name under the h1 (h1 rule), the EN page has none.
const strip = (p: LearnPage) =>
  JSON.stringify(p, (k, v) => (k === "subtitle" ? undefined : typeof v === "string" && !KEEP.includes(k) && !CARD.test(v) ? "" : v));

const allCards = (b: Block) =>
  b.t === "cards" ? b.cards
  : b.t === "pokerTable" ? [...b.board, ...(b.board2 ?? []), ...b.seats.flatMap((s) => s.cards)]
  : b.t === "handRanks" ? b.rows.flatMap((r) => r.cards)
  : b.t === "versus" ? [...b.board, ...b.sides.flatMap((s) => s.cards)]
  : b.t === "grid" ? b.items.flatMap((it) => it.cards ?? [])
  : [];

describe.each(PAGE_SLUGS)("%s", (slug) => {
  it("RU and EN have the same structure and cards", async () => {
    const [ru, en] = await Promise.all([loadPage("ru", slug), loadPage("en", slug)]);
    expect(ru && en).toBeTruthy();
    expect(strip(en!)).toBe(strip(ru!));
  });
  it("cards are valid and no face-up card repeats inside a block", async () => {
    const p = (await loadPage("ru", slug))!;
    for (const s of p.sections) for (const b of s.blocks) {
      for (const c of allCards(b)) expect(() => parseCardCode(specCode(c))).not.toThrow();
      const codes = cardCodesOf(b);
      expect(new Set(codes).size, `${s.id}: duplicate card`).toBe(codes.length);
    }
  });
  it("section ids unique, related slugs exist", async () => {
    const p = (await loadPage("ru", slug))!;
    expect(new Set(p.sections.map((s) => s.id)).size).toBe(p.sections.length);
    for (const r of p.related) expect(PAGE_SLUGS as readonly string[]).toContain(r);
  });
});
