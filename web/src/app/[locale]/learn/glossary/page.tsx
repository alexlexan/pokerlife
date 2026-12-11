// /learn/glossary — the poker glossary index (frame OPK4V8rqib desktop, BTQ6XumcAm mobile). The terms are localized
// here and filtered on the client (GlossaryView). Rebuilt hourly so «Термин дня» follows the date.
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GlossaryView, type GlossaryItem } from "@/components/learn/glossary-view";
import { GLOSSARY, GLOSSARY_POPULAR, termOfDay } from "@/content/learn/glossary";
import { routing } from "@/i18n/routing";
import { ruleLinks, shownRu, termLink } from "@/lib/learn/glossary-links";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export const revalidate = 86400;

const isLocale = (l: string): l is Locale => (routing.locales as readonly string[]).includes(l);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "learn.glossary" });
  return pageMetadata({ locale, path: "/learn/glossary", title: t("seoTitle"), description: t("seoDescription") });
}

export default async function GlossaryPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc = (isLocale(locale) ? locale : routing.defaultLocale) as Locale;
  const t = await getTranslations({ locale: loc, namespace: "learn.glossary" });
  const common = t("commonRules");

  const items: GlossaryItem[] = await Promise.all(
    GLOSSARY.map(async (term) => ({
      slug: term.slug,
      en: term.en,
      ru: shownRu(term, loc),
      ruSearch: term.ru,
      cat: term.cat,
      def: term.def[loc],
      ...(term.also ? { also: term.also } : {}),
      ...(term.hot ? { hot: true } : {}),
      ...(term.example ? { example: { cards: term.example.cards, caption: term.example.caption[loc] } } : {}),
      see: (term.see ?? []).flatMap((s) => {
        const l = termLink(s, loc);
        return l ? [{ slug: l.slug, en: l.en }] : [];
      }),
      rules: (await ruleLinks(loc, term.rules ?? [], common)).map(({ href, label }) => ({ href, label })),
    })),
  );
  const day = termOfDay(new Date());

  return (
    <GlossaryView
      items={items}
      termOfDay={{ slug: day.slug, en: day.en, ru: shownRu(day, loc), def: day.def[loc] }}
      popular={GLOSSARY_POPULAR.flatMap((s) => termLink(s, loc) ?? [])}
    />
  );
}
