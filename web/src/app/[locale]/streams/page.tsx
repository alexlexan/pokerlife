import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { streamsQuery } from "@/lib/queries";
import { revalidate } from "@/lib/server-data";
import { TAG } from "@/lib/cache-tags";
import type { Locale } from "@/lib/seo";
import { StreamsView } from "./streams-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo.streams" });
  return pageMetadata({ locale, path: "/streams", title: t("title"), description: t("description") });
}

export default async function StreamsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  await qc.prefetchQuery(streamsQuery(revalidate(30, [TAG.streams]))); // never throws; the client retries on failure
  return (
    <HydrationBoundary state={dehydrate(qc)}>
      <StreamsView />
    </HydrationBoundary>
  );
}
