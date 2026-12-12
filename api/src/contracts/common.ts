/**
 * Shared pieces of the public response contracts (zod, used in tests and by the type generator only —
 * never imported by the running API, so zod stays a devDependency).
 * Dates are ISO strings: what `res.json` makes of a `Date`.
 */
import { z } from "zod";

export const isoDate = z.iso.datetime();
export const nullableDate = isoDate.nullable();
export const str = z.string().nullable();
export const num = z.number().nullable();
export const int = z.int().nullable();

/** What a user wears (shop cosmetics) wherever their face is shown: catalog ids or null. */
export const userLookSchema = z.object({ frame: str, nick: str, badge: str }).describe("Equipped cosmetics: catalog ids or null");

/**
 * Festival / event status as the public endpoints return it: derived from startDate/endDate, day-granular in the
 * venue zone (Festival.timezone, default Europe/Moscow); the stored value only when there is no startDate
 * (api/src/lib/phase.ts).
 */
export const eventStatusSchema = z.enum(["UPCOMING", "ONGOING", "FINISHED"]);
export const streamKindSchema = z.enum(["PLAYER", "TOURNAMENT", "STREAMER"]);
export const platformSchema = z.enum(["TWITCH", "YOUTUBE"]);
export const postCategorySchema = z.enum(["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"]);
export const postOriginSchema = z.enum(["TG", "WEB", "DATA"]);

/** A `PlayerResult` row as stored (routes return it without a select). */
export const playerResultSchema = z.object({
  id: z.string(),
  playerId: z.string(),
  eventId: str,
  position: int,
  prize: num,
  currency: str,
  prizeUsd: num.describe("`prize` in USD (converted at write time); null for an unknown currency"),
  date: nullableDate,
  country: str,
  tournamentName: str,
  seriesName: str,
  online: z.boolean(),
  externalId: str.describe("Hendon Mob result id"),
  source: z.enum(["HENDONMOB", "MANUAL"]),
  createdAt: isoDate,
});

/** An `Event` row as stored (festival schedule, GET /events). */
export const eventRowSchema = z.object({
  id: z.string(),
  slug: z.string(),
  nameEn: z.string(),
  nameRu: str,
  series: str,
  location: str,
  country: str,
  startDate: nullableDate,
  endDate: nullableDate,
  buyIn: num,
  prizePool: num,
  prizePoolUsd: num.describe("`prizePool` in USD (converted at write time)"),
  entries: int,
  currency: str,
  status: eventStatusSchema,
  festivalId: str,
  externalId: str,
  gameType: str,
  guarantee: num,
  flight: str,
  reEntry: z.boolean().nullable(),
  createdAt: isoDate,
  updatedAt: isoDate,
});
