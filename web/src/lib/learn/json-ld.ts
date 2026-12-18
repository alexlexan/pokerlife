// web/src/lib/learn/json-ld.ts — schema.org data of the learn routes: breadcrumbs, the rules article, the hub's
// game list; the glossary's DefinedTermSet lives in glossary-json-ld.ts (client-safe) and is re-exported here.
import type { LearnPage } from "@/content/learn/types";
import { breadcrumbList } from "@/lib/server-data";
import { SITE_NAME, SITE_URL, absoluteUrl, type Locale } from "@/lib/seo";

/** Home → Обучение → … → the page, from [name, path] pairs (paths are locale-free, "/learn/omaha"). */
export function learnBreadcrumb(locale: Locale, home: string, items: [name: string, path: string][]) {
  return breadcrumbList([[home, absoluteUrl("/", locale)], ...items.map(([n, p]): [string, string] => [n, absoluteUrl(p, locale)])]);
}

export { glossarySetId, glossaryTermSet } from "./glossary-json-ld";

/** First publication of the learn section: `datePublished` of every page (pages carry only `updated`). */
export const LEARN_PUBLISHED = "2026-12-11";

/** PokerLoop as author and publisher: name and url inline (Google reads them without resolving the `@id`). */
const ORGANIZATION = { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: SITE_NAME, url: SITE_URL };

const RESOURCE_TYPE: Record<Locale, string> = { ru: "Правила игры", en: "Game rules" };
export const STRATEGY_RESOURCE_TYPE: Record<Locale, string> = { ru: "Стратегия", en: "Strategy guide" };
/** The OG card of a strategy article (`[slug]/opengraph-image.tsx`); also its JSON-LD `image`. No hash suffix: the
 *  route has no groups or parallel segments. */
export const strategyOgImage = (slug: string, locale: Locale) => `${absoluteUrl(`/learn/strategy/${slug}`, locale)}/opengraph-image`;

/**
 * A rules or guide page as an Article that is also a LearningResource; `dateModified` from `page.updated`,
 * `datePublished` the section's launch (never after the modification).
 */
export function learnArticle(
  page: Omit<LearnPage, "tile" | "related"> & { related?: string[] },
  locale: Locale,
  path: string,
  level: string,
  opts: {
    image?: string;
    /** learningResourceType; default is the rules one. */
    resourceType?: string;
    /** ISO date of the first publication; default is the section's launch. Never later than `updated`. */
    published?: string;
  } = {},
) {
  const published = opts.published ?? LEARN_PUBLISHED;
  const url = absoluteUrl(path, locale);
  return {
    "@context": "https://schema.org",
    "@type": ["Article", "LearningResource"],
    headline: (page.h1 ?? page.title).replace(/ /g, " "),
    name: page.title,
    description: page.seo.description,
    inLanguage: locale,
    datePublished: page.updated && page.updated < published ? page.updated : published,
    ...(page.updated ? { dateModified: page.updated } : {}),
    image: opts.image ?? `${SITE_URL}/og/${locale}.png`,
    author: ORGANIZATION,
    publisher: ORGANIZATION,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    about: { "@type": "Thing", name: page.title },
    educationalLevel: level,
    learningResourceType: opts.resourceType ?? RESOURCE_TYPE[locale],
    timeRequired: `PT${page.minutes}M`,
    isAccessibleForFree: true,
  };
}

/** An ordered list of learn pages (the hub's games). */
export function learnItemList(locale: Locale, name: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: absoluteUrl(it.path, locale),
    })),
  };
}
