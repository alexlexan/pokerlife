import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { leaderboardQuery } from "@/lib/queries";
import { revalidate } from "@/lib/server-data";
import type { Locale } from "@/lib/seo";
import { LeaderboardView } from "./leaderboard-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "predictions" });
  return pageMetadata({ locale, path: "/predictions/leaderboard", title: t("leaderboardTitle"), description: t("subtitle") });
}

export default async function LeaderboardPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  await qc.prefetchQuery(leaderboardQuery(revalidate(60))); // never throws; the client retries on failure
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <LeaderboardView />
    </HydrationBoundary>
  );
}
