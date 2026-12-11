// «Термин дня»: picked in the browser from the viewer's local date, so the glossary pages stay fully static.
import type { Rich } from "@/content/learn/types";

/** What the «Термин дня» box shows: one localized term. */
export interface TermOfDayItem {
  slug: string;
  en: string;
  /** Russian name; empty on the English page. */
  ru: string;
  def: Rich;
}

/** Days since the epoch by the viewer's local calendar (changes at local midnight). */
export const localDay = (date: Date) => Math.floor((date.getTime() - date.getTimezoneOffset() * 60_000) / 86_400_000);

/** Index of that day's term in a pool of `count` terms: walks the glossary in sort order, one term a day. */
export const termOfDayIndex = (count: number, day: number) => ((day % count) + count) % count;

/** The term for that day from a pool (the glossary index has every term). */
export const pickTermOfDay = <T>(pool: readonly T[], day: number): T | undefined =>
  pool.length ? pool[termOfDayIndex(pool.length, day)] : undefined;

/** Static JSON of the term at `index` in one locale (app/learn-data/tod), for the box on term pages. */
export const termOfDayUrl = (locale: string, index: number) => `/learn-data/tod/${locale}/${index}.json`;

/** The file changes only with a deploy that edits the glossary: a day in the browser, a week stale at most. */
export const TERM_OF_DAY_CACHE = "public, max-age=86400, stale-while-revalidate=604800";
