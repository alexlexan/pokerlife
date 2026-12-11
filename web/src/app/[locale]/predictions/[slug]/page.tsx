import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { marketQuery } from "@/lib/queries";
import { marketQuestion, marketRules } from "@/lib/markets";
import { fetchDetail } from "@/lib/server-data";
import { metaDescription, type Locale } from "@/lib/seo";
import type { MarketDetail } from "@/types/api";
import { MarketView } from "./market-view";

type Props = { params: Promise<{ locale: string; slug: string }> };

/** Shared by generateMetadata and the page (one request); null = 404, API down throws (never a false 404). */
const getMarket = (slug: string) => fetchDetail<MarketDetail>("/markets", slug, 30);

// No paths at build time: each one is rendered on first visit, then served from cache (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const m = await getMarket(slug);
  if (!m) return {};
  const title = marketQuestion(m, locale);
  return pageMetadata({ locale, path: `/predictions/${m.slug}`, title, description: metaDescription(marketRules(m, locale) ?? title) });
}

export default async function MarketPage({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const m = await getMarket(slug);
  if (!m) notFound();
  const qc = makeQueryClient();
  qc.setQueryData(marketQuery(slug).queryKey, m);
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <MarketView slug={slug} />
    </HydrationBoundary>
  );
}
