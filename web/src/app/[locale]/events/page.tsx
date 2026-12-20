import type { Metadata } from "next";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { makeQueryClient } from "@/lib/query-client";
import { pageMetadata } from "@/lib/page-metadata";
import { festivalsQuery } from "@/lib/queries";
import { breadcrumbList, localName, revalidate } from "@/lib/server-data";
import { TAG } from "@/lib/cache-tags";
import { festivalMinBuyIn } from "@/lib/derive";
import { festivalEventLd, festivalSummary } from "@/lib/event-jsonld";
import { absoluteUrl, metaDescription, type Locale } from "@/lib/seo";
import type { Festival } from "@/types/api";
import { EventsView } from "./events-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo.events" });
  return pageMetadata({ locale, path: "/events", title: t("title"), description: t("description") });
}

/** schema.org Event for a festival; null when Google would reject it (no date or place). */
function festivalEvent(f: Festival, locale: Locale, pageUrl: string, describe: (name: string, details: string) => string) {
  const buyIn = festivalMinBuyIn(f);
  const name = localName(f, locale);
  return festivalEventLd(f, {
    type: "Event",
    name,
    description: metaDescription(describe(name, festivalSummary(f, locale).details)),
    url: pageUrl,
    offer: buyIn ? { price: buyIn.amount, currency: buyIn.currency, url: pageUrl, aggregate: true } : null,
  });
}

export default async function EventsPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "nav" });
  const qc = makeQueryClient();
  // Same three lists the view reads: the active tab (UPCOMING by default), the tab counts and the featured one.
  await Promise.all(
    (["UPCOMING", "FINISHED", "ONGOING"] as const).map((s) => qc.prefetchQuery(festivalsQuery(s, revalidate(60, [TAG.festivals])))),
  );
  const upcoming = qc.getQueryData<Festival[]>(festivalsQuery("UPCOMING").queryKey) ?? [];
  const pageUrl = absoluteUrl("/events", locale);
  const tSeo = await getTranslations({ locale, namespace: "seo.festival" });
  const events = upcoming
    .map((f) => festivalEvent(f, locale, pageUrl, (name, details) => tSeo("description", { name, details })))
    .filter((e) => e !== null);

  return (
    <>
      <JsonLd
        data={[
          ...events,
          breadcrumbList([
            [t("home"), absoluteUrl("/", locale)],
            [t("events"), pageUrl],
          ]),
        ]}
      />
      <HydrationBoundary state={dehydrate(qc)}>
        <EventsView />
      </HydrationBoundary>
    </>
  );
}
