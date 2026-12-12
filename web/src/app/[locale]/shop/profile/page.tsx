import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { revalidate } from "@/lib/server-data";
import type { Locale } from "@/lib/seo";
import { shopQuery } from "@/entities/shop";
import { CosmeticsCatalog } from "@/widgets/shop-cosmetics";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "shop.catalog" });
  return pageMetadata({ locale, path: "/shop/profile", title: t("title"), description: t("lead") });
}

export default async function ShopProfilePage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  // prefetchQuery never throws; the client retries on failure
  await qc.prefetchQuery(shopQuery(revalidate(60)));
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <CosmeticsCatalog />
    </HydrationBoundary>
  );
}
