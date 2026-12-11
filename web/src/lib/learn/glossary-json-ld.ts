// web/src/lib/learn/glossary-json-ld.ts — the glossary's DefinedTermSet. Client-safe (only lib/seo): the index view
// builds it from the terms it already has, so the 28 KB block is not sent a second time in the RSC payload.
import { absoluteUrl, type Locale } from "@/lib/seo";

/** `@id` of the glossary as a DefinedTermSet (the index declares it, term pages reference it). */
export const glossarySetId = (locale: Locale) => `${absoluteUrl("/learn/glossary", locale)}#terms`;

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
