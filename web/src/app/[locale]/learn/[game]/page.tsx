// /learn/<game> — a game-rules page, prerendered for every slug in GAME_SLUGS; any other slug is a 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { GAME_SLUGS, loadPage, loadTiles } from "@/content/learn/registry";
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
  return pageMetadata({ locale: locale as Locale, path: `/learn/${game}`, title: page.seo.title, description: page.seo.description });
}

export default async function GamePage({ params }: Props) {
  const { locale, game } = await params;
  setRequestLocale(locale);
  const page = await loadPage(locale, game);
  if (!page) notFound();
  const related = await loadTiles(locale, page.related);
  return <LearnPageView page={page} related={related} />;
}
