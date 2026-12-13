import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { FestivalDetail, MarketsPage } from "@/types/api";
import { JsonLd } from "@/components/seo/json-ld";
import { formatDateRange, formatMoney } from "@/lib/format";
import { OG_LOCALE, SITE_NAME, absoluteUrl, alternates, metaDescription, type Locale } from "@/lib/seo";
import { apiFetch } from "@/lib/api";
import { breadcrumbList, fetchDetail, localName, revalidate } from "@/lib/server-data";
import { QuestTrack, festivalTargets } from "@/features/quest-marks";
import { PAGE } from "@/lib/ui";
import { FestivalView } from "./festival-view";

interface Params {
  params: Promise<{ locale: string; slug: string }>;
}

/** Shared by generateMetadata and the page (one request); null = 404, API down throws. */
const getFestival = (slug: string) => fetchDetail<FestivalDetail>("/festivals", slug, 60);

function describe(f: FestivalDetail, locale: Locale) {
  const name = localName(f, locale);
  const place = [f.venue, f.location, f.country].filter(Boolean).join(", ");
  const dates = formatDateRange(f.startDate, f.endDate, locale);
  const gtd = f.guarantee != null ? formatMoney(f.guarantee, f.guaranteeCurrency ?? "USD", locale, true) : "";
  return { name, place, details: [dates, place, gtd && `GTD ${gtd}`].filter(Boolean).join(", ") };
}

// No paths at build time: each one is rendered on first visit, then served from cache (ISR).
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const f = await getFestival(slug);
  if (!f) return {};
  const t = await getTranslations({ locale, namespace: "seo.festival" });
  const d = describe(f, locale);
  const path = `/events/${f.slug}`;
  const title = t("title", { name: d.name });
  const description = metaDescription(t("description", { name: d.name, details: d.details }));
  const images = f.coverUrl ? [{ url: f.coverUrl, alt: d.name }] : [{ url: `/og/${locale}.png`, width: 1200, height: 630, alt: d.name }];
  return {
    title,
    description,
    alternates: alternates(path, locale),
    openGraph: { type: "website", siteName: SITE_NAME, locale: OG_LOCALE[locale], url: absoluteUrl(path, locale), title, description, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

export default async function FestivalPage({ params }: Params) {
  const { locale: l, slug } = await params;
  setRequestLocale(l);
  const locale = l as Locale;
  // the series' prediction markets (every status) for the «Прогнозы» tab, fetched alongside the series; none if the API fails
  const [f, markets] = await Promise.all([
    getFestival(slug),
    apiFetch<MarketsPage>(`/markets?status=all&festival=${encodeURIComponent(slug)}`, revalidate(60))
      .then((r) => r.markets)
      .catch(() => []),
  ]);
  if (!f) notFound();

  const tNav = await getTranslations({ locale, namespace: "nav" });
  const d = describe(f, locale);
  const url = absoluteUrl(`/events/${f.slug}`, locale);
  const currency = f.guaranteeCurrency ?? "USD";

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "SportsEvent",
            name: d.name,
            sport: "Poker",
            ...(f.startDate ? { startDate: f.startDate } : {}),
            ...(f.endDate ? { endDate: f.endDate } : {}),
            eventStatus: "https://schema.org/EventScheduled",
            eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
            ...(d.place
              ? {
                  location: {
                    "@type": "Place",
                    name: f.venue ?? f.location ?? d.place,
                    address: {
                      "@type": "PostalAddress",
                      ...(f.location ? { addressLocality: f.location } : {}),
                      ...(f.country ? { addressCountry: f.country } : {}),
                    },
                  },
                }
              : {}),
            ...(f.coverUrl ? { image: [f.coverUrl] } : {}),
            ...(f.series ? { superEvent: { "@type": "EventSeries", name: f.series } } : {}),
            ...(f.events.length
              ? {
                  subEvent: f.events.slice(0, 50).map((e) => ({
                    "@type": "SportsEvent",
                    name: localName(e, locale),
                    ...(e.startDate ? { startDate: e.startDate } : {}),
                    ...(e.buyIn != null
                      ? { offers: { "@type": "Offer", price: e.buyIn, priceCurrency: e.currency ?? currency, url } }
                      : {}),
                  })),
                }
              : {}),
            url,
          },
          breadcrumbList([
            [tNav("home"), absoluteUrl("/", locale)],
            [tNav("events"), absoluteUrl("/events", locale)],
            [d.name, url],
          ]),
        ]}
      />
      <FestivalView festival={f} markets={markets} locale={locale} />
      <div className={PAGE}>
        <QuestTrack targets={festivalTargets(f.id, f.status)} className="mb-10" />
      </div>
    </>
  );
}
