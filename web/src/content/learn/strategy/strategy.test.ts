// web/src/content/learn/strategy/strategy.test.ts — every live article: RU/EN parity (strings blanked), valid cards,
// tokens resolve, every claim holds, terms exist and belong to one article, related exist, SEO title length.
import { describe, expect, it } from "vitest";
import { glossaryTerm } from "../glossary";
import { cardCodesOf, parseCardCode, specCode } from "@/lib/learn/cards";
import { DESCRIPTION_MAX } from "@/lib/learn/term-seo";
import { allCards } from "../test-utils";
import { checkClaim } from "@/lib/learn/strategy/claims";
import { mapStrings, resolveTokens, tokensIn } from "@/lib/learn/strategy/tokens";
import { STRATEGY, STRATEGY_SLUGS, loadStrategyHub, loadStrategyRaw } from "./registry";
import type { StrategyPage } from "./types";

const KEEP = ["t", "c", "state", "id", "tone", "size", "marker", "pos", "tool", "hero", "kind", "hand", "action", "situation", "from", "to", "group", "level", "slug"];
// Seat stack/bet/pot strings are display text («бб» vs «bb»), so they are blanked like any other text.
const CARD = /^[2-9TJQKAx][shdcx]$/;
const strip = (p: StrategyPage) =>
  JSON.stringify(p, (k, v) => (k === "subtitle" ? undefined : typeof v === "string" && !KEEP.includes(k) && !CARD.test(v) ? "" : v));
const STRATEGY_TITLE_MAX = 50; // + " | PokerLoop" ≈ 60
const DESCRIPTION_MIN = 60;

const all = async () => Promise.all(STRATEGY_SLUGS.map(async (s) => [s, (await loadStrategyRaw("ru", s))!, (await loadStrategyRaw("en", s))!] as const));

describe.each(STRATEGY_SLUGS)("%s", (slug) => {
  it("RU and EN: same structure, claims, terms, tokens", async () => {
    const [ru, en] = [(await loadStrategyRaw("ru", slug))!, (await loadStrategyRaw("en", slug))!];
    expect(strip(en)).toBe(strip(ru));
    expect(en.claims).toEqual(ru.claims);
    expect(en.terms).toEqual(ru.terms);
    expect(en.related).toEqual(ru.related);
    expect(tokensIn(JSON.stringify(en)).sort()).toEqual(tokensIn(JSON.stringify(ru)).sort());
  });
  it("tokens resolve in both locales", async () => {
    for (const l of ["ru", "en"] as const) {
      const p = (await loadStrategyRaw(l, slug))!;
      expect(() => mapStrings(p, (s) => resolveTokens(s, l))).not.toThrow();
    }
  });
  it("tool-block texts are plain (the card is a link): no `](`", async () => {
    for (const l of ["ru", "en"] as const) {
      const p = (await loadStrategyRaw(l, slug))!;
      for (const sec of p.sections) for (const b of sec.blocks) if (b.t === "tool") expect(b.text, `${l}: ${b.text}`).not.toContain("](");
    }
  });
  it("every claim holds", async () => {
    const p = (await loadStrategyRaw("ru", slug))!;
    for (const c of p.claims) expect(checkClaim(c), JSON.stringify(c)).toMatchObject({ ok: true });
  }, 30_000); // exact preflop equity takes ~0.5 s a claim
  it("cards valid, no face-up card twice in a block, section ids unique", async () => {
    const p = (await loadStrategyRaw("ru", slug))!;
    expect(new Set(p.sections.map((s) => s.id)).size).toBe(p.sections.length);
    for (const s of p.sections)
      for (const b of s.blocks) {
        const codes = cardCodesOf(b);
        for (const c of allCards(b)) expect(() => parseCardCode(specCode(c))).not.toThrow();
        expect(new Set(codes).size, `${s.id}: duplicate card`).toBe(codes.length);
      }
  });
  it("inline card codes {Ah} are valid", async () => {
    for (const l of ["ru", "en"] as const) {
      const p = (await loadStrategyRaw(l, slug))!;
      JSON.stringify(p, (_, v) => {
        if (typeof v === "string") for (const m of v.matchAll(/\{([^{}]{2})\}/g)) expect(() => parseCardCode(m[1]), `${l}: ${m[0]}`).not.toThrow();
        return v;
      });
    }
  });
  it("shape: 3–5 takeaways, 3 related strategy articles, terms exist, title ≤ 50", async () => {
    for (const l of ["ru", "en"] as const) {
      const p = (await loadStrategyRaw(l, slug))!;
      expect(p.slug).toBe(slug);
      expect(p.group).toBe(STRATEGY.find((x) => x.slug === slug)!.group);
      expect(p.seo.description.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
      expect(p.takeaways.length).toBeGreaterThanOrEqual(3);
      expect(p.takeaways.length).toBeLessThanOrEqual(5);
      expect(p.seo.title.length, p.seo.title).toBeLessThanOrEqual(STRATEGY_TITLE_MAX);
      expect(p.seo.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
      for (const t of p.terms) expect(glossaryTerm(t), t).toBeTruthy();
      for (const r of p.related) expect(STRATEGY_SLUGS).toContain(r);
    }
  });
});

it("a glossary term belongs to at most one article", async () => {
  const seen = new Map<string, string>();
  for (const [slug, ru] of await all())
    for (const t of ru.terms) {
      expect(seen.get(t), `${t}: ${seen.get(t)} and ${slug}`).toBeUndefined();
      seen.set(t, slug);
    }
});

it("RU and EN hubs have the same structure, seo.title fits", async () => {
  const [ru, en] = await Promise.all([loadStrategyHub("ru"), loadStrategyHub("en")]);
  const stripHub = (h: unknown) => JSON.stringify(h, (k, v) => (typeof v === "string" && k !== "tool" ? "" : v));
  expect(stripHub(en)).toBe(stripHub(ru));
  for (const h of [ru!, en!]) {
    for (const it of h.tools.items) expect(it.text, it.text).not.toContain("](");
    expect(h.seo.title.length, h.seo.title).toBeLessThanOrEqual(STRATEGY_TITLE_MAX);
    expect(h.seo.description.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(h.seo.description.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
  }
});
