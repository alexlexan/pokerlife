// /learn/glossary — the poker glossary index (frame OPK4V8rqib desktop, BTQ6XumcAm mobile). The terms are localized
// here and filtered on the client (GlossaryView). Fully static; «Термин дня» is picked in the browser
// (TermOfDay).
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { GlossaryView, type GlossaryItem } from "@/components/learn/glossary-view";
import { JsonLd } from "@/components/seo/json-ld";
import { GLOSSARY, GLOSSARY_POPULAR, glossaryTerm } from "@/content/learn/glossary";
import { routing } from "@/i18n/routing";
import { ruleLinks, shownRu } from "@/lib/learn/glossary-links";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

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
  const [t, tLearn, tNav] = await Promise.all([
    getTranslations({ locale: loc, namespace: "learn.glossary" }),
    getTranslations({ locale: loc, namespace: "learn" }),
    getTranslations({ locale: loc, namespace: "nav" }),
  ]);
  const common = t("commonRules");

  const ruleLabels: Record<string, string> = {};
  const items: GlossaryItem[] = await Promise.all(
    GLOSSARY.map(async (term) => {
      const rules = await ruleLinks(loc, term.rules ?? [], common);
      for (const r of rules) ruleLabels[r.href] = r.label;
      const see = (term.see ?? []).filter((s) => glossaryTerm(s));
      return {
        slug: term.slug,
        en: term.en,
        ru: shownRu(term, loc),
        ...(loc === "ru" ? {} : { ruSearch: term.ru }),
        cat: term.cat,
        def: term.def[loc],
        ...(term.also ? { also: term.also } : {}),
        ...(term.hot ? { hot: true } : {}),
        ...(term.example ? { example: { cards: term.example.cards, caption: term.example.caption[loc] } } : {}),
        ...(see.length ? { see } : {}),
        ...(rules.length ? { rules: rules.map((r) => r.href) } : {}),
      };
    }),
  );

  return (
    <>
      <JsonLd
        data={learnBreadcrumb(loc, tNav("home"), [
          [tLearn("title"), "/learn"],
          [t("crumb"), "/learn/glossary"],
        ])}
      />
      {/* the DefinedTermSet JSON-LD is rendered by GlossaryView from `items` */}
      <GlossaryView
        items={items}
        popular={GLOSSARY_POPULAR.filter((s) => glossaryTerm(s))}
        ruleLabels={ruleLabels}
        seo={{ name: t("title"), description: t("seoDescription") }}
      />
    </>
  );
}
