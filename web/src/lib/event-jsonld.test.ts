import { describe, expect, it } from "vitest";
import { festivalEventLd, type FestivalLd } from "./event-jsonld";

const fest: FestivalLd = {
  startDate: "2027-01-10",
  endDate: "2027-01-20",
  status: "UPCOMING",
  venue: "Casino Barrière",
  location: "Paris",
  country: "France",
  coverUrl: "https://img/cover.jpg",
  series: "European Poker Tour",
  sourceUrl: "https://ept.example",
  guarantee: null,
  guaranteeCurrency: null,
};
const input = { type: "SportsEvent" as const, name: "EPT Paris", description: "EPT Paris: dates", url: "https://site/events/ept", offer: null };

describe("festivalEventLd", () => {
  it("returns null without a place or a start date (Google rejects such an Event)", () => {
    expect(festivalEventLd({ ...fest, venue: null, location: null, country: null }, input)).toBeNull();
    expect(festivalEventLd({ ...fest, startDate: null }, input)).toBeNull();
  });

  it("gives the festival description, organizer, status and place", () => {
    const ld = festivalEventLd(fest, input)!;
    expect(ld).toMatchObject({
      description: "EPT Paris: dates",
      eventStatus: "https://schema.org/EventScheduled",
      organizer: { "@type": "Organization", name: "European Poker Tour", url: "https://ept.example" },
      location: { name: "Casino Barrière", address: { addressLocality: "Paris", addressCountry: "France" } },
      image: ["https://img/cover.jpg"],
    });
  });

  it("subEvents inherit place, image, status, organizer; offers carry availability while on sale", () => {
    const ld = festivalEventLd(fest, {
      ...input,
      subEvents: [
        { name: "Main Event", startDate: "2027-01-12", endDate: null, offer: { price: 5300, currency: "EUR", url: input.url } },
        { name: "No date", startDate: null, endDate: null, offer: null },
      ],
    })!;
    const subs = ld.subEvent as Record<string, unknown>[];
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({
      description: "Main Event — EPT Paris",
      eventStatus: "https://schema.org/EventScheduled",
      location: ld.location,
      image: ["https://img/cover.jpg"],
      organizer: ld.organizer,
      offers: { "@type": "Offer", price: 5300, priceCurrency: "EUR", availability: "https://schema.org/InStock" },
    });
  });

  it("aggregate offer uses lowPrice; no availability once finished", () => {
    const ld = festivalEventLd({ ...fest, status: "FINISHED" }, { ...input, offer: { price: 100, currency: "USD", url: "u", aggregate: true } })!;
    expect(ld.offers).toEqual({ "@type": "AggregateOffer", lowPrice: 100, priceCurrency: "USD", url: "u" });
  });
});
