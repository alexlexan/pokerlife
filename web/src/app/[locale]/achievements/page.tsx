import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { revalidate } from "@/lib/server-data";
import type { Locale } from "@/lib/seo";
import { achievementsQuery } from "@/entities/achievement";
import { AchievementsView } from "@/widgets/achievements";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "achievements" });
  return pageMetadata({ locale, path: "/achievements", title: t("title"), description: t("description") });
}

export default async function AchievementsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  // prefetchQuery never throws; the client retries on failure
  await qc.prefetchQuery(achievementsQuery(revalidate(600)));
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <AchievementsView />
    </HydrationBoundary>
  );
}
