// web/src/content/learn/links.test.ts — every /learn link in the content resolves (page, term, #anchor), and RU and EN
// link to the same places. content.test.ts blanks all text, link targets included, so links are checked here.
import { describe, it, expect } from "vitest";
import { GLOSSARY, glossaryTerm } from "./glossary";
import { PAGE_SLUGS, loadHub, loadPage } from "./registry";
import { STRATEGY_SLUGS, loadStrategyHub, loadStrategyRaw } from "./strategy/registry";
import { isQuizGame } from "@/lib/learn/quiz-games";
import type { LearnPage } from "./types";
import type { StrategyPage } from "./strategy/types";

const LINK = /\]\((\/learn[^)\s]*)\)/g;
/** `[label](/learn/…)` targets in rich text plus `href` fields (hub cards and pills), in document order. */
function targets(x: unknown): string[] {
  const out: string[] = [];
  JSON.stringify(x, (k, v) => {
    if (typeof v === "string") {
      if (k === "href" && v.startsWith("/learn")) out.push(v);
      for (const m of v.matchAll(LINK)) out.push(m[1]);
    }
    return v;
  });
  return out;
}

const TOOLS = ["equity", "icm", "ranges"];
const pages = new Map<string, LearnPage>();
const strategyPages = new Map<string, StrategyPage>();
async function strategyPage(slug: string) {
  if (!strategyPages.has(slug)) strategyPages.set(slug, (await loadStrategyRaw("ru", slug))!);
  return strategyPages.get(slug)!;
}
async function page(slug: string) {
  if (!pages.has(slug)) pages.set(slug, (await loadPage("ru", slug))!);
  return pages.get(slug)!;
}

/** Null when the link resolves, otherwise why it doesn't. */
async function broken(href: string): Promise<string | null> {
  const [path, anchor, extra] = href.split("#");
  if (extra !== undefined) return "two #";
  const m = /^\/learn(?:\/([^/?]+)(?:\/([^/?]+))?)?$/.exec(path.startsWith("/learn/tools/") ? path.split("?")[0] : path);
  if (!m) return "not a learn route";
  const [, first, second] = m;
  let ids: string[] = [];
  if (!first) ids = [];
  else if (first === "quiz" && (!second || isQuizGame(second))) ids = [];
  else if (first === "glossary" && !second) ids = [];
  else if (first === "tools" && second && TOOLS.includes(second)) ids = [];
  else if (first === "strategy" && !second) ids = [];
  else if (first === "strategy" && STRATEGY_SLUGS.includes(second!)) {
    const p = await strategyPage(second!);
    ids = [...p.sections.map((s) => s.id), ...(p.faq.length ? ["faq"] : [])];
  }
  else if (first === "glossary") {
    const t = glossaryTerm(second!);
    if (!t) return `no term ${second}`;
    ids = [...(t.page?.ru.map((s) => s.id) ?? []), ...(t.page?.faq.ru.length ? ["faq"] : [])];
  } else if (!second && PAGE_SLUGS.includes(first)) {
    const p = await page(first);
    ids = [...p.sections.map((s) => s.id), ...(p.faq.length ? ["faq"] : [])];
  } else return `no page ${path}`;
  if (anchor !== undefined && !ids.includes(anchor)) return `no #${anchor} on ${path}`;
  return null;
}

async function expectResolves(where: string, hrefs: string[]) {
  for (const h of hrefs) expect(await broken(h), `${where} → ${h}`).toBeNull();
}

describe("learn links", () => {
  it.each(PAGE_SLUGS)("%s: links resolve, RU and EN link the same targets in each section", async (slug) => {
    const [ru, en] = await Promise.all([loadPage("ru", slug), loadPage("en", slug)]);
    await expectResolves(`ru/${slug}`, targets(ru));
    await expectResolves(`en/${slug}`, targets(en));
    const parts = (p: LearnPage) => [p.lead, ...p.sections, p.faq, p.related.map((r) => `](/learn/${r})`)].map((x) => targets(x).sort());
    expect(parts(en!)).toEqual(parts(ru!));
  });

  it("hub links resolve and match across languages", async () => {
    const [ru, en] = await Promise.all([loadHub("ru"), loadHub("en")]);
    await expectResolves("ru/hub", targets(ru));
    await expectResolves("en/hub", targets(en));
    expect(targets(en).sort()).toEqual(targets(ru).sort());
  });

  it("strategy hub and articles: links resolve, RU and EN link the same targets", async () => {
    const [ru, en] = await Promise.all([loadStrategyHub("ru"), loadStrategyHub("en")]);
    await expectResolves("ru/strategy hub", targets(ru));
    await expectResolves("en/strategy hub", targets(en));
    expect(targets(en).sort()).toEqual(targets(ru).sort());
    for (const slug of STRATEGY_SLUGS) {
      const [a, b] = await Promise.all([loadStrategyRaw("ru", slug), loadStrategyRaw("en", slug)]);
      await expectResolves(`ru/strategy/${slug}`, targets(a));
      await expectResolves(`en/strategy/${slug}`, targets(b));
      const parts = (p: StrategyPage) => [p.lead, ...p.sections, p.faq, p.takeaways, p.sources].map((x) => targets(x).sort());
      expect(parts(b!), slug).toEqual(parts(a!));
    }
  });

  it("strategy and tool links: known targets resolve, bad ones don't", async () => {
    expect(await broken("/learn/strategy")).toBeNull();
    expect(await broken("/learn/tools/equity?hands=AhKh")).toBeNull();
    expect(await broken("/learn/tools/nope")).toMatch(/no page/);
    expect(await broken("/learn/strategy/nope")).toMatch(/no page/);
  });

  it("glossary links resolve and match across languages", async () => {
    for (const t of GLOSSARY) {
      const ru = targets([t.def.ru, t.example?.caption.ru, t.page?.lead.ru, t.page?.ru, t.page?.faq.ru]);
      const en = targets([t.def.en, t.example?.caption.en, t.page?.lead.en, t.page?.en, t.page?.faq.en]);
      await expectResolves(t.slug, [...ru, ...en]);
      expect(en.sort(), t.slug).toEqual(ru.sort());
    }
  });

  it("every rules page links to the glossary at least 5 times and has 3+ related pages", async () => {
    for (const slug of PAGE_SLUGS) {
      const p = await page(slug);
      const terms = new Set(targets(p).filter((h) => h.startsWith("/learn/glossary/")));
      expect(terms.size, slug).toBeGreaterThanOrEqual(5);
      expect(p.related.length, slug).toBeGreaterThanOrEqual(3);
      expect(p.related, slug).not.toContain(slug);
    }
  });

  it("game terms link their own rules page; the resolver rejects bad targets", async () => {
    for (const t of GLOSSARY.filter((x) => x.cat === "games")) {
      expect(t.rules?.length, t.slug).toBeTruthy();
      if (PAGE_SLUGS.includes(t.slug)) expect(t.rules, t.slug).toContain(t.slug);
    }
    expect(await broken("/learn/glossary/nope")).toMatch(/no term/);
    expect(await broken("/learn/omaha#nope")).toMatch(/no #nope/);
    expect(await broken("/learn/nope")).toMatch(/no page/);
    expect(await broken("/learn/texas-holdem#pot-odds")).toBeNull();
  });
});
