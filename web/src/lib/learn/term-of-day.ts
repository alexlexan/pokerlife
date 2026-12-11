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

/** The term for that day: walks the glossary in sort order, one term a day. */
export const pickTermOfDay = <T>(pool: readonly T[], day: number): T | undefined =>
  pool.length ? pool[((day % pool.length) + pool.length) % pool.length] : undefined;

/** Static JSON with every term's {slug, en, ru, def} in one locale, for the box on term pages. */
export const termOfDayUrl = (locale: string) => `/api/learn/term-of-day/${locale}`;
