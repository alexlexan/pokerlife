import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { leaderboardQuery, marketsQuery } from "@/lib/queries";
import { revalidate } from "@/lib/server-data";
import type { Locale } from "@/lib/seo";
import { PredictionsView } from "./predictions-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "predictions" });
  return pageMetadata({ locale, path: "/predictions", title: t("title"), description: t("subtitle") });
}

export default async function PredictionsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  // prefetchQuery never throws; the client retries on failure
  await Promise.all([
    qc.prefetchQuery(marketsQuery("open", undefined, revalidate(30))),
    qc.prefetchQuery(leaderboardQuery(revalidate(60))),
  ]);
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <PredictionsView />
    </HydrationBoundary>
  );
}
