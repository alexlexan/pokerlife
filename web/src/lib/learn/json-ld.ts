// web/src/lib/learn/json-ld.ts — schema.org data of the learn routes: breadcrumbs, the rules article, the hub's
// game list and the glossary's DefinedTermSet (its @id is what every term page's DefinedTerm points at).
import type { LearnPage } from "@/content/learn/types";
import { breadcrumbList } from "@/lib/server-data";
import { SITE_URL, absoluteUrl, type Locale } from "@/lib/seo";

/** Home → Обучение → … → the page, from [name, path] pairs (paths are locale-free, "/learn/omaha"). */
export function learnBreadcrumb(locale: Locale, home: string, items: [name: string, path: string][]) {
  return breadcrumbList([[home, absoluteUrl("/", locale)], ...items.map(([n, p]): [string, string] => [n, absoluteUrl(p, locale)])]);
}

/** `@id` of the glossary as a DefinedTermSet (the index declares it, term pages reference it). */
export const glossarySetId = (locale: Locale) => `${absoluteUrl("/learn/glossary", locale)}#terms`;

/** A rules or guide page as an Article that is also a LearningResource; `dateModified` from `page.updated`. */
export function learnArticle(page: LearnPage, locale: Locale, path: string, level: string) {
  const url = absoluteUrl(path, locale);
  return {
    "@context": "https://schema.org",
    "@type": ["Article", "LearningResource"],
    headline: (page.h1 ?? page.title).replace(/ /g, " "),
    name: page.title,
    description: page.seo.description,
    inLanguage: locale,
    ...(page.updated ? { dateModified: page.updated } : {}),
    image: `${SITE_URL}/og/${locale}.png`,
    author: { "@id": `${SITE_URL}/#organization` },
    publisher: { "@id": `${SITE_URL}/#organization` },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    about: { "@type": "Thing", name: page.title },
    educationalLevel: level,
    learningResourceType: "Game rules",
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

/** The glossary index: the set with every term (name and url only, to keep the page light). */
export function glossaryTermSet(locale: Locale, name: string, description: string, terms: readonly { en: string; slug: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "DefinedTermSet",
    "@id": glossarySetId(locale),
    name,
    description,
    url: absoluteUrl("/learn/glossary", locale),
    inLanguage: locale,
    hasDefinedTerm: terms.map((t) => ({
      "@type": "DefinedTerm",
      name: t.en,
      url: absoluteUrl(`/learn/glossary/${t.slug}`, locale),
    })),
  };
}
