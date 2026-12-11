// web/src/lib/learn/glossary-links.ts — server helpers for the glossary routes: «Правила» links of a term (page titles
// from the registry; slugs without content are skipped) and a term's localized names.
import { glossaryTerm } from "@/content/learn/glossary";
import { loadPage } from "@/content/learn/registry";
import type { GlossaryTerm } from "@/content/learn/types";
import type { Locale } from "@/lib/seo";

export interface RuleLink {
  href: string;
  label: string;
  /** The page's tile line (term page «Где почитать»). */
  text?: string;
}

/** `slug` → link; "learn" is the hub's common rules. Null when the page has no content yet. */
export async function ruleLink(locale: Locale, slug: string, commonRules: string): Promise<RuleLink | null> {
  if (slug === "learn") return { href: "/learn", label: commonRules };
  const page = await loadPage(locale, slug);
  return page ? { href: `/learn/${slug}`, label: page.title, text: page.tile?.text } : null;
}

export async function ruleLinks(locale: Locale, slugs: readonly string[], commonRules: string): Promise<RuleLink[]> {
  const links = await Promise.all(slugs.map((s) => ruleLink(locale, s, commonRules)));
  return links.filter((l): l is RuleLink => l !== null);
}

/** The Russian name a locale shows next to the headword (none on the English pages). */
export const shownRu = (t: GlossaryTerm, locale: Locale) => (locale === "ru" ? t.ru : "");

/** A term as a small link (see also, prev/next, popular). */
export function termLink(slug: string, locale: Locale) {
  const t = glossaryTerm(slug);
  return t ? { slug, en: t.en, ru: shownRu(t, locale) } : null;
}
