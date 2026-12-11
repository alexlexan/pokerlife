// web/src/content/learn/glossary.test.ts — counts and order from the design, links, definitions, example cards.
import { describe, it, expect } from "vitest";
import { cardCodesOf, specCode } from "@/lib/learn/cards";
import { sortKey } from "@/lib/learn/glossary-sort";
import { GLOSSARY, findTerm } from "./glossary";
import { GLOSSARY_A_K } from "./glossary-a-k";
import { GLOSSARY_L_Z } from "./glossary-l-z";
import { PAGE_SLUGS, loadHub } from "./registry";

const tokens = (s: string) => [...s.matchAll(/\{([2-9TJQKA][shdc])\}/g)].map((m) => m[1]);

describe("glossary", () => {
  it("299 terms, unique slugs", () => {
    expect(GLOSSARY_A_K.length + GLOSSARY_L_Z.length).toBe(299);
    expect(GLOSSARY.length).toBe(299);
    expect(new Set(GLOSSARY.map((t) => t.slug)).size).toBe(GLOSSARY.length);
  });
  it("sorted by sortKey", () => {
    const keys = GLOSSARY.map((t) => sortKey(t.en));
    expect([...keys].sort((a, b) => a.localeCompare(b))).toEqual(keys);
  });
  it("category counts match the design", () => {
    const n = (c: string) => GLOSSARY.filter((t) => t.cat === c).length;
    expect([n("actions"), n("table"), n("hands"), n("games"), n("tournaments"), n("slang")]).toEqual([50, 58, 63, 23, 37, 68]);
  });
  it("links resolve", () => {
    const slugs = new Set(GLOSSARY.map((t) => t.slug));
    for (const t of GLOSSARY) {
      for (const s of [...(t.see ?? []), ...(t.page?.see ?? [])]) expect(slugs.has(s), `${t.slug} → ${s}`).toBe(true);
      for (const r of [...(t.rules ?? []), ...(t.page?.reads ?? []).map((x) => x.slug)])
        expect([...PAGE_SLUGS, "learn"] as string[], `${t.slug} → rules ${r}`).toContain(r);
    }
  });
  it("no term page is a dead end: 2+ related terms or a «Где почитать» rules link, and other terms link to it", () => {
    const incoming = new Map<string, number>();
    for (const t of GLOSSARY) for (const s of t.see ?? []) incoming.set(s, (incoming.get(s) ?? 0) + 1);
    for (const t of GLOSSARY) {
      expect((t.see?.length ?? 0) >= 2 || (t.rules?.length ?? 0) > 0, t.slug).toBe(true);
      if (!t.rules?.length) expect(incoming.get(t.slug) ?? 0, `${t.slug}: no term links to it`).toBeGreaterThan(0);
    }
  });
  it("every term has both definitions; examples have no duplicate cards and match their captions", () => {
    for (const t of GLOSSARY) {
      expect(t.def.ru && t.def.en, t.slug).toBeTruthy();
      if (t.example) {
        const c = cardCodesOf({ t: "cards", cards: t.example.cards });
        expect(new Set(c).size, t.slug).toBe(c.length);
        const inline = [tokens(t.example.caption.ru), tokens(t.example.caption.en)];
        for (const tk of inline) if (tk.length) expect(tk, t.slug).toEqual(t.example.cards.map(specCode));
      }
    }
  });
  it("a rich term page has the same structure in RU and EN", () => {
    for (const t of GLOSSARY) {
      if (!t.page) continue;
      const shape = (ss: typeof t.page.ru) => ss.map((s) => [s.id, s.blocks.map((b) => b.t)]);
      expect(shape(t.page.en), t.slug).toEqual(shape(t.page.ru));
      expect(t.page.faq.en.length, t.slug).toBe(t.page.faq.ru.length);
      expect(t.page.lead.ru && t.page.lead.en, t.slug).toBeTruthy();
    }
  });
  it("every hub teaser chip names a term (RU and EN point at the same one)", async () => {
    const [ru, en] = await Promise.all([loadHub("ru"), loadHub("en")]);
    const slugs = (h: typeof ru) => h!.glossary.terms.map((n) => findTerm(n)?.slug);
    expect(slugs(ru)).not.toContain(undefined);
    expect(slugs(ru)).toEqual(slugs(en));
  });
});
