// /learn/hand-rankings — the hand rankings guide (a 404 until its content is registered in GUIDE_SLUGS).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { JsonLd } from "@/components/seo/json-ld";
import { loadPage, loadTiles } from "@/content/learn/registry";
import { learnArticle, learnBreadcrumb } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

const SLUG = "hand-rankings";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = await loadPage(locale, SLUG);
  if (!page) return {};
  return pageMetadata({
    locale: locale as Locale,
    path: `/learn/${SLUG}`,
    title: page.seo.title,
    description: page.seo.description,
    type: "article",
    modifiedTime: page.updated,
  });
}

export default async function HandRankingsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const page = await loadPage(locale, SLUG);
  if (!page) notFound();
  const [related, t, tNav] = await Promise.all([
    loadTiles(locale, page.related),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const path = `/learn/${SLUG}`;
  const loc = locale as Locale;
  return (
    <>
      <JsonLd
        data={[
          learnArticle(page, loc, path, t(`level.${page.level}`)),
          learnBreadcrumb(loc, tNav("home"), [
            [t("title"), "/learn"],
            [page.title, path],
          ]),
        ]}
      />
      <LearnPageView page={page} related={related} kind="guide" />
    </>
  );
}
