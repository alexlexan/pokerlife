// web/src/content/learn/strategy/registry.ts — the strategy articles that are live. An article is live when it is
// listed here AND ru/<slug>.ts + en/<slug>.ts exist. Add articles here as each batch is written (spec: the 18 slugs).
// loadStrategy returns the page as the site shows it: chart tokens resolved, openTable shares computed.
import { routing } from "@/i18n/routing";
import { openShare } from "@/lib/learn/strategy/chart-facts";
import { mapStrings, resolveTokens } from "@/lib/learn/strategy/tokens";
import type { Locale } from "@/lib/seo";
import type { StrategyGroup, StrategyHub, StrategyPage } from "./types";

// Empty until Task 12 adds { slug: "positions", group: "basics" }.
export const STRATEGY: readonly { slug: string; group: StrategyGroup }[] = [];
export const STRATEGY_SLUGS: readonly string[] = STRATEGY.map((s) => s.slug);
/** «Путь новичка», по порядку; только живые статьи. */
export const STRATEGY_PATH: readonly string[] = ["positions", "starting-hands", "odds-and-outs", "bankroll", "player-types"].filter((s) =>
  STRATEGY_SLUGS.includes(s),
);

const isLocale = (l: string): l is Locale => (routing.locales as readonly string[]).includes(l);

/** The article as written (tokens unresolved) — for the content tests. */
export async function loadStrategyRaw(locale: string, slug: string): Promise<StrategyPage | null> {
  if (!isLocale(locale) || !STRATEGY_SLUGS.includes(slug)) return null;
  return ((await import(`./${locale}/${slug}`)) as { default: StrategyPage }).default;
}

export async function loadStrategy(locale: string, slug: string): Promise<StrategyPage | null> {
  const raw = await loadStrategyRaw(locale, slug);
  if (!raw || !isLocale(locale)) return null;
  const page = mapStrings(raw, (s) => resolveTokens(s, locale));
  for (const s of page.sections)
    for (const b of s.blocks) if (b.t === "openTable") for (const r of b.rows) r.pct = openShare(b.stack, r.hero);
  return page;
}

export async function loadStrategyHub(locale: string): Promise<StrategyHub | null> {
  if (!isLocale(locale)) return null;
  return ((await import(`./${locale}/hub`)) as { default: StrategyHub }).default;
}

/** Live articles as cards (hub, «Читайте также», glossary backlinks), in registry order. */
export async function loadStrategyCards(locale: string, slugs: readonly string[] = STRATEGY_SLUGS) {
  const pages = await Promise.all(slugs.map((s) => loadStrategy(locale, s)));
  return pages.flatMap((p) => (p ? [{ slug: p.slug, group: p.group, title: p.title, card: p.card, level: p.level, minutes: p.minutes, terms: p.terms }] : []));
}
export type StrategyCardData = Awaited<ReturnType<typeof loadStrategyCards>>[number];
