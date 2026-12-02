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
import { absoluteUrl, type Locale } from "@/lib/seo";
import type { Festival } from "@/types/api";
import { EventsView } from "./events-view";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  const t = await getTranslations({ locale, namespace: "seo.events" });
  return pageMetadata({ locale, path: "/events", title: t("title"), description: t("description") });
}

/** schema.org Event for a festival; only fields the API actually has. */
function festivalEvent(f: Festival, locale: Locale, pageUrl: string) {
  const buyIn = festivalMinBuyIn(f);
  const address = [f.location, f.country].filter(Boolean).join(", ");
  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: localName(f, locale),
    ...(f.series ? { superEvent: { "@type": "EventSeries", name: f.series } } : {}),
    startDate: f.startDate,
    ...(f.endDate ? { endDate: f.endDate } : {}),
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    ...(address
      ? {
          location: {
            "@type": "Place",
            name: f.location ?? address,
            address: {
              "@type": "PostalAddress",
              ...(f.location ? { addressLocality: f.location } : {}),
              ...(f.country ? { addressCountry: f.country } : {}),
            },
          },
        }
      : {}),
    ...(f.coverUrl ? { image: [f.coverUrl] } : {}),
    ...(buyIn
      ? {
          offers: {
            "@type": "AggregateOffer",
            lowPrice: buyIn.amount,
            priceCurrency: buyIn.currency,
            url: pageUrl,
          },
        }
      : {}),
    url: pageUrl,
  };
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

  return (
    <>
      <JsonLd
        data={[
          ...upcoming.filter((f) => f.startDate).map((f) => festivalEvent(f, locale, pageUrl)),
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
