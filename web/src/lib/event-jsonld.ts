import { formatDateRange, formatMoney } from "@/lib/format";
import type { EventStatus } from "@/types/api";

/** The festival fields the schema.org Event needs (shared by Festival and FestivalDetail). */
export type FestivalLd = {
  startDate: string | null;
  endDate: string | null;
  status: EventStatus;
  venue: string | null;
  location: string | null;
  country: string | null;
  coverUrl: string | null;
  series: string | null;
  sourceUrl: string | null;
  guarantee: number | null;
  guaranteeCurrency: string | null;
};

/** "dates, place, GTD $1M" of a festival: the meta description and the Event description both use it. */
export function festivalSummary(f: FestivalLd, locale: string) {
  const place = [f.venue, f.location, f.country].filter(Boolean).join(", ");
  const dates = formatDateRange(f.startDate, f.endDate, locale);
  const gtd = f.guarantee != null ? formatMoney(f.guarantee, f.guaranteeCurrency ?? "USD", locale, true) : "";
  return { place, details: [dates, place, gtd && `GTD ${gtd}`].filter(Boolean).join(", ") };
}

export type OfferLd = { price: number; currency: string; url: string; aggregate?: boolean };

export type SubEventLd = {
  name: string;
  startDate: string | null;
  endDate: string | null;
  offer: OfferLd | null;
};

export type FestivalEventLdInput = {
  type: "Event" | "SportsEvent";
  name: string;
  description: string;
  url: string;
  offer: OfferLd | null;
  subEvents?: SubEventLd[];
};

const SCHEDULED = "https://schema.org/EventScheduled";
const OFFLINE = "https://schema.org/OfflineEventAttendanceMode";
const IN_STOCK = "https://schema.org/InStock";

function place(f: FestivalLd) {
  if (!f.venue && !f.location && !f.country) return null;
  return {
    "@type": "Place",
    name: f.venue ?? f.location ?? f.country,
    address: {
      "@type": "PostalAddress",
      ...(f.location ? { addressLocality: f.location } : {}),
      ...(f.country ? { addressCountry: f.country } : {}),
    },
  };
}

/** Buy-ins stay on sale until the series is over; no sale date is known, so validFrom is left out rather than guessed. */
function offer(o: OfferLd, status: EventStatus) {
  return {
    "@type": o.aggregate ? "AggregateOffer" : "Offer",
    ...(o.aggregate ? { lowPrice: o.price } : { price: o.price }),
    priceCurrency: o.currency,
    url: o.url,
    ...(status === "FINISHED" ? {} : { availability: IN_STOCK }),
  };
}

/**
 * schema.org Event for a festival, with its tournaments as subEvents that inherit the place, image and status.
 * Null without a start date or a place: Google rejects an Event missing either, so none is better than an invalid one.
 * Only fields we actually know: no performer, no validFrom.
 */
export function festivalEventLd(f: FestivalLd, input: FestivalEventLdInput): Record<string, unknown> | null {
  const location = place(f);
  if (!f.startDate || !location) return null;
  const image = f.coverUrl ? { image: [f.coverUrl] } : {};
  const organizer = f.series
    ? { organizer: { "@type": "Organization", name: f.series, ...(f.sourceUrl ? { url: f.sourceUrl } : {}) } }
    : {};
  const subEvents = (input.subEvents ?? []).filter((e) => e.startDate);
  return {
    "@context": "https://schema.org",
    "@type": input.type,
    name: input.name,
    description: input.description,
    ...(input.type === "SportsEvent" ? { sport: "Poker" } : {}),
    startDate: f.startDate,
    ...(f.endDate ? { endDate: f.endDate } : {}),
    eventStatus: SCHEDULED,
    eventAttendanceMode: OFFLINE,
    location,
    ...image,
    ...organizer,
    ...(f.series ? { superEvent: { "@type": "EventSeries", name: f.series } } : {}),
    ...(input.offer ? { offers: offer(input.offer, f.status) } : {}),
    ...(subEvents.length
      ? {
          subEvent: subEvents.map((e) => ({
            "@type": input.type,
            name: e.name,
            description: `${e.name} — ${input.name}`,
            ...(input.type === "SportsEvent" ? { sport: "Poker" } : {}),
            startDate: e.startDate,
            ...(e.endDate ? { endDate: e.endDate } : {}),
            eventStatus: SCHEDULED,
            eventAttendanceMode: OFFLINE,
            location,
            ...image,
            ...organizer,
            ...(e.offer ? { offers: offer(e.offer, f.status) } : {}),
            url: input.url,
          })),
        }
      : {}),
    url: input.url,
  };
}
