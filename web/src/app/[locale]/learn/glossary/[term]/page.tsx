// /learn/glossary/<term> — one glossary term (frame kTcuI6mcBJ desktop, jrCt5rxsRT mobile), prerendered for every
// term; any other slug is a 404. Rebuilt hourly so «Термин дня» in the aside follows the date.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TermView, type TermLink, type TermRead } from "@/components/learn/term-view";
import { GLOSSARY, glossaryTerm, termOfDay } from "@/content/learn/glossary";
import { routing } from "@/i18n/routing";
import { richToPlain } from "@/lib/learn/cards";
import { letterOf } from "@/lib/learn/glossary-sort";
import { ruleLinks, shownRu, termLink } from "@/lib/learn/glossary-links";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; term: string }> };

export const dynamicParams = false;
export const revalidate = 86400;
export function generateStaticParams() {
  return GLOSSARY.map((t) => ({ term: t.slug }));
}

const isLocale = (l: string): l is Locale => (routing.locales as readonly string[]).includes(l);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, term: slug } = await params;
  const term = glossaryTerm(slug);
  if (!term || !isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "learn.glossary" });
  const def = richToPlain(term.def[locale]);
  return pageMetadata({
    locale,
    path: `/learn/glossary/${slug}`,
    title: t("termTitle", { en: term.en, ru: term.ru.split(",")[0].trim() }),
    description: def.length > 200 ? `${def.slice(0, 197).trimEnd()}…` : def,
  });
}

export default async function TermPage({ params }: Props) {
  const { locale, term: slug } = await params;
  setRequestLocale(locale);
  const term = glossaryTerm(slug);
  if (!term || !isLocale(locale)) notFound();
  const t = await getTranslations({ locale, namespace: "learn.glossary" });

  const i = GLOSSARY.indexOf(term);
  const link = (x: (typeof GLOSSARY)[number] | undefined): TermLink | undefined =>
    x ? { slug: x.slug, en: x.en, ru: shownRu(x, locale) } : undefined;
  const see = (term.page?.see ?? term.see ?? []).flatMap((s) => termLink(s, locale) ?? []);
  const reads: TermRead[] = term.page?.reads
    ? term.page.reads.map((r) => ({
        href: `/learn/${r.slug}`,
        title: r.title[locale],
        text: r.text[locale],
      }))
    : (await ruleLinks(locale, term.rules ?? [], t("commonRules"))).map((r) => ({ href: r.href, title: r.label, text: r.text }));
  const day = termOfDay(new Date());

  return (
    <TermView
      term={term}
      locale={locale}
      see={see}
      reads={reads}
      prev={link(GLOSSARY[i - 1])}
      next={link(GLOSSARY[i + 1])}
      termOfDay={{ slug: day.slug, en: day.en, ru: shownRu(day, locale), def: day.def[locale] }}
      letters={[...new Set(GLOSSARY.map((x) => letterOf(x.en)))]}
      total={GLOSSARY.length}
    />
  );
}
