// /learn/<game> — a game-rules page, prerendered for every slug in GAME_SLUGS; any other slug is a 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { JsonLd } from "@/components/seo/json-ld";
import { QuestTrack, ruleTargets } from "@/features/quest-marks";
import { PAGE } from "@/lib/ui";
import { GAME_SLUGS, loadPage, loadTiles } from "@/content/learn/registry";
import { learnArticle, learnBreadcrumb } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; game: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return GAME_SLUGS.map((game) => ({ game }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, game } = await params;
  const page = await loadPage(locale, game);
  if (!page) return {};
  return pageMetadata({
    locale: locale as Locale,
    path: `/learn/${game}`,
    title: page.seo.title,
    description: page.seo.description,
    type: "article",
    modifiedTime: page.updated,
  });
}

export default async function GamePage({ params }: Props) {
  const { locale, game } = await params;
  setRequestLocale(locale);
  const page = await loadPage(locale, game);
  if (!page) notFound();
  const [related, t, tNav] = await Promise.all([
    loadTiles(locale, page.related),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  const path = `/learn/${game}`;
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
      <LearnPageView page={page} related={related} />
      <div className={PAGE}>
        <QuestTrack targets={ruleTargets(game)} className="mb-10" />
      </div>
    </>
  );
}
