// /learn/hand-rankings — the hand rankings guide (a 404 until its content is registered in GUIDE_SLUGS).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { loadPage, loadTiles } from "@/content/learn/registry";
import { pageMetadata } from "@/lib/page-metadata";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

const SLUG = "hand-rankings";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const page = await loadPage(locale, SLUG);
  if (!page) return {};
  return pageMetadata({ locale: locale as Locale, path: `/learn/${SLUG}`, title: page.seo.title, description: page.seo.description });
}

export default async function HandRankingsPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const page = await loadPage(locale, SLUG);
  if (!page) notFound();
  const related = await loadTiles(locale, page.related);
  return <LearnPageView page={page} related={related} kind="guide" />;
}
