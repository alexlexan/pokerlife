// /learn/glossary/<term> — one glossary term (frame kTcuI6mcBJ desktop, jrCt5rxsRT mobile), prerendered for every
// term; any other slug is a 404. Fully static; «Термин дня» in the aside is
// picked in the browser (TermOfDay).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TermView, type TermLink, type TermRead } from "@/components/learn/term-view";
import { GLOSSARY, glossaryTerm } from "@/content/learn/glossary";
import { STRATEGY_SLUGS } from "@/content/learn/strategy/list";
import { loadStrategy, loadStrategyRaw } from "@/content/learn/strategy/registry";
import { QuestTrack, termTargets } from "@/features/quest-marks";
import { routing } from "@/i18n/routing";
import { letterOf } from "@/lib/learn/glossary-sort";
import { ruleLinks, shownRu, termLink } from "@/lib/learn/glossary-links";
import { termSeo } from "@/lib/learn/term-seo";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";

type Props = { params: Promise<{ locale: string; term: string }> };
export const dynamicParams = false;
export function generateStaticParams() {
  return GLOSSARY.map((t) => ({ term: t.slug }));
}

const isLocale = (l: string): l is Locale => (routing.locales as readonly string[]).includes(l);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, term: slug } = await params;
  const term = glossaryTerm(slug);
  if (!term || !isLocale(locale)) return {};
  return pageMetadata({ locale, path: `/learn/glossary/${slug}`, ...termSeo(term, locale), type: "article" });
}

export default async function TermPage({ params }: Props) {
  const { locale, term: slug } = await params;
  setRequestLocale(locale);
  const term = glossaryTerm(slug);
  if (!term || !isLocale(locale)) notFound();
  const [t, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "learn.glossary" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);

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
  // the article that explains this term goes first; none live (or none for the term) → unchanged
  // (found by the raw `terms`, then only that article is loaded with its tokens resolved)
  const raws = await Promise.all(STRATEGY_SLUGS.map((s) => loadStrategyRaw(locale, s)));
  const owner = raws.find((p) => p?.terms.includes(slug));
  const strategy = owner ? await loadStrategy(locale, owner.slug) : null;
  const strategyHref = strategy ? `/learn/strategy/${strategy.slug}` : "";
  const readsAll: TermRead[] = strategy
    ? [
        { href: strategyHref, title: `${t("moreInStrategy")}: ${strategy.title}`, text: strategy.card },
        ...reads.filter((r) => r.href !== strategyHref),
      ]
    : reads;

  return (
    <>
      <TermView
        term={term}
        locale={locale}
        see={see}
        reads={readsAll}
        prev={link(GLOSSARY[i - 1])}
        next={link(GLOSSARY[i + 1])}
        letters={[...new Set(GLOSSARY.map((x) => letterOf(x.en)))]}
        total={GLOSSARY.length}
        home={tNav("home")}
      />
      <div className={PAGE}>
        <QuestTrack targets={termTargets(slug)} className="mb-10" />
      </div>
    </>
  );
}
