import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { revalidate } from "@/lib/server-data";
import type { Locale } from "@/lib/seo";
import { achievementsQuery } from "@/entities/achievement";
import { shopQuery } from "@/entities/shop";
import { ShopView } from "@/widgets/shop";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "shop" });
  return pageMetadata({ locale, path: "/shop", title: t("title"), description: t("lead") });
}

export default async function ShopPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  // prefetchQuery never throws; the client retries on failure
  await Promise.all([qc.prefetchQuery(shopQuery(revalidate(60))), qc.prefetchQuery(achievementsQuery(revalidate(600)))]);
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <ShopView />
    </HydrationBoundary>
  );
}
