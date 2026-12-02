/**
 * Festival / event status derived from its dates (the stored `status` column is only a fallback).
 *
 * Rules, day-granular in the venue's zone (`Festival.timezone`; an event uses its festival's; DEFAULT_TZ without one):
 * - no startDate → the stored status (nothing to derive from);
 * - today < start day → UPCOMING; today > end day → FINISHED; otherwise ONGOING. No endDate → a one-day item.
 * - "day" of a stored value: exactly 00:00:00.000 UTC means a date-only value (the data desk sends "2026-12-03" —
 *   a wall-clock day, see fields.ts), so its UTC calendar day is taken as is; any other value is an instant and is
 *   read in the venue zone ("2026-12-03T03:00Z" in Las Vegas is Dec 2).
 * There is no CANCELLED/POSTPONED in the enum yet; when one is added it should win over the dates here and in SQL.
 *
 * `phase()` (TS, for rows already loaded) and `phaseSql()` (filters and sorting in SQL) implement the same rule —
 * change them together.
 */
import { Prisma } from "../generated/prisma/client";

export type Phase = "UPCOMING" | "ONGOING" | "FINISHED";
export const DEFAULT_TZ = "Europe/Moscow";
/** Sort rank of a phase in lists (the enum's order, as the stored column sorted before). */
export const PHASES: readonly Phase[] = ["UPCOMING", "ONGOING", "FINISHED"];

export interface Dated {
  startDate: Date | null;
  endDate: Date | null;
  status: Phase;
}

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * The canonical IANA name of `tz` ("europe/minsk" → "Europe/Minsk"), or null when it is not one. Offsets ("+03:00",
 * "UTC+3") are refused although Intl takes some: Postgres reads them POSIX-style, sign inverted. Writes store the
 * canonical name, so the SQL fallback (exact match in pg_timezone_names) and phase() agree.
 */
export function canonicalTimezone(tz: string): string | null {
  if (!/^[A-Za-z][A-Za-z0-9_+\-]*(\/[A-Za-z0-9_+\-]+)*$/.test(tz) || /^(UTC|GMT)[+-]/i.test(tz)) return null;
  try {
    return new Intl.DateTimeFormat("en", { timeZone: tz }).resolvedOptions().timeZone;
  } catch {
    return null;
  }
}

function formatter(tz: string | null | undefined): Intl.DateTimeFormat {
  const zone = (tz && canonicalTimezone(tz)) || DEFAULT_TZ;
  let f = formatters.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" });
    formatters.set(zone, f);
  }
  return f;
}

/** "YYYY-MM-DD" of a stored date in the venue zone (UTC midnight = date-only value, kept as is). */
export function dayOf(date: Date, tz: string | null | undefined): string {
  if (date.getTime() % DAY_MS === 0) return date.toISOString().slice(0, 10);
  return formatter(tz).format(date);
}

/** "YYYY-MM-DD" of `now` in the venue zone. */
function today(now: Date, tz: string | null | undefined): string {
  return formatter(tz).format(now);
}

const dayIndex = (day: string) => Date.parse(day + "T00:00:00Z") / DAY_MS;

export function phase(row: Dated, tz: string | null | undefined, now: Date): Phase {
  if (!row.startDate) return row.status;
  const t = today(now, tz);
  if (t < dayOf(row.startDate, tz)) return "UPCOMING";
  if (t > dayOf(row.endDate ?? row.startDate, tz)) return "FINISHED";
  return "ONGOING";
}

/** The row with `status` replaced by its phase. */
export function withPhase<T extends Dated>(row: T, tz: string | null | undefined, now: Date): T {
  return { ...row, status: phase(row, tz, now) };
}

/** Length of a series in days (start and end inclusive) and today's day number while it is ONGOING. */
export function seriesDays(
  row: Dated,
  tz: string | null | undefined,
  now: Date,
): { dayNumber: number | null; totalDays: number | null } {
  if (!row.startDate) return { dayNumber: null, totalDays: null };
  const start = dayIndex(dayOf(row.startDate, tz));
  const end = dayIndex(dayOf(row.endDate ?? row.startDate, tz));
  const totalDays = Math.max(1, end - start + 1);
  const ongoing = phase(row, tz, now) === "ONGOING";
  return { dayNumber: ongoing ? dayIndex(today(now, tz)) - start + 1 : null, totalDays };
}

/**
 * `phase()` as an SQL expression (text) over the `startDate` / `endDate` / `status` columns of table alias `alias`
 * (a trusted identifier, never user input); `tz` is the venue zone expression (may be NULL). A zone Postgres does not
 * know (NULL, legacy or hand-edited rows) falls back to DEFAULT_TZ instead of failing the whole query with
 * "time zone … not recognized"; the zone list is read once per query (an uncorrelated sub-select → InitPlan).
 */
export function phaseSql(alias: string, tz: Prisma.Sql, now: Date): Prisma.Sql {
  const start = Prisma.raw(`${alias}."startDate"`);
  const end = Prisma.raw(`COALESCE(${alias}."endDate", ${alias}."startDate")`);
  const status = Prisma.raw(`${alias}."status"::text`);
  // the zone is resolved once per row in a fenced sub-select (OFFSET 0 keeps the planner from inlining it, which
  // would repeat the pg_timezone_names scan — ~15 ms — once per use); the name list is hashed once per query
  const zone = Prisma.sql`(CASE WHEN ${tz} IN (SELECT name FROM pg_timezone_names) THEN ${tz} ELSE ${DEFAULT_TZ} END)`;
  const z = Prisma.raw("tzq.z");
  const day = (col: Prisma.Sql) =>
    Prisma.sql`(CASE WHEN (${col} AT TIME ZONE 'UTC')::time = '00:00' THEN (${col} AT TIME ZONE 'UTC')::date ELSE (${col} AT TIME ZONE ${z})::date END)`;
  const t = Prisma.sql`((${now}::timestamptz) AT TIME ZONE ${z})::date`;
  return Prisma.sql`(SELECT CASE WHEN ${start} IS NULL THEN ${status} WHEN ${t} < ${day(start)} THEN 'UPCOMING' WHEN ${t} > ${day(end)} THEN 'FINISHED' ELSE 'ONGOING' END FROM (SELECT ${zone} AS z OFFSET 0) tzq)`;
}

/** ORDER BY rank of a phase expression (UPCOMING, ONGOING, FINISHED). */
export function phaseRankSql(expr: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`(CASE ${expr} WHEN 'UPCOMING' THEN 0 WHEN 'ONGOING' THEN 1 ELSE 2 END)`;
}

/**
 * ORDER BY list for lists by phase: UPCOMING, ONGOING, FINISHED; upcoming/ongoing soonest first, finished newest
 * first; undated rows last in their group; `id` breaks ties (stable pages). `phase` / `start` are column expressions.
 */
export function phaseOrderSql(phase: Prisma.Sql, start: Prisma.Sql): Prisma.Sql {
  return Prisma.sql`${phaseRankSql(phase)}, (CASE WHEN ${phase} = 'FINISHED' THEN ${start} END) DESC NULLS LAST, (CASE WHEN ${phase} <> 'FINISHED' THEN ${start} END) ASC NULLS LAST, id ASC`;
}
