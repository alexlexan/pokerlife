/** Festivals (series): GET /festivals, /festivals/:slug, /festivals/:slug/events/:eventSlug/results (routes/festivals.ts). */
import { z } from "zod";
import { eventRowSchema, eventStatusSchema, int, isoDate, nullableDate, num, playerResultSchema, str } from "./common";
import { postSummarySchema } from "./posts";

/**
 * Festival columns (`FESTIVAL_PUBLIC_SELECT`; tier, liveCoverage and hendonmobId are internal) plus the
 * totals over its events.
 */
const festivalBase = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  series: str,
  location: str,
  country: str,
  startDate: nullableDate,
  endDate: nullableDate,
  status: eventStatusSchema,
  coverUrl: str,
  guarantee: num,
  guaranteeCurrency: str,
  guaranteeUsd: num.describe("guarantee in USD, else the biggest event guarantee in USD; null when unknown"),
  playersLeft: int,
  sourceUrl: str.describe("Official site of the series (the hero's «Сайт серии» link)"),
  venue: str,
  timezone: str.describe("IANA zone of the venue; schedule times are shown in it"),
  createdAt: isoDate,
  updatedAt: isoDate,
  prizePool: num.describe("Sum of the events' prize pools in USD; null when none is known"),
  entries: int.describe("Sum of the events' entries; null when none is known"),
  dayNumber: int.describe("Today's day of the series (1 = start day, venue zone) while ONGOING, else null"),
  totalDays: int.describe("Days from start through end inclusive (1 without endDate); null without startDate"),
});

/** An event inside a festival list item. */
export const tournamentEventSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  startDate: nullableDate,
  endDate: nullableDate,
  buyIn: num,
  currency: str,
  status: eventStatusSchema,
  prizePool: num,
  entries: int,
  guarantee: num.describe("In the event's currency"),
});

/** GET /festivals — a list item. */
export const festivalSchema = festivalBase.extend({ events: z.array(tournamentEventSchema) });

/** Event as listed on a festival page (full schedule row). */
export const festivalEventSchema = eventRowSchema.extend({
  resultsTotal: z.int().describe("All results of the event; `FestivalDetail.results` holds only its top 20"),
});

export const resultPlayerSchema = z.object({
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  photoUrl: str,
  flagEmoji: str,
});

/** A place in an event's table (festival page, GET …/events/:eventSlug/results). */
export const festivalResultSchema = playerResultSchema.extend({
  eventSlug: str,
  player: resultPlayerSchema,
});

/** GET /festivals/:slug */
export const festivalDetailSchema = festivalBase.extend({
  videos: z.array(z.string()).describe("Our YouTube videos about the series: video ids, in display order"),
  events: z.array(festivalEventSchema),
  results: z.array(festivalResultSchema),
  seriesResults: z.array(festivalResultSchema).describe(
    "Our players' live results not linked to a schedule event, matched to the series by the Hendon Mob series name and the dates; the page groups them by tournamentName",
  ),
  posts: z.array(postSummarySchema),
});
