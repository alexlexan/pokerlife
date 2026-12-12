// api/src/lib/festivalSeries.ts — which of our players' results belong to a festival (series page «Results» tab).
// Results come from Hendon Mob per player; the schedule comes from PokerDiscover / the Hendon Mob calendar with a
// row per flight and its own event numbers, so a result rarely maps to one schedule row (agents never sent
// eventSlug: ARC-2 of the 2026-12-02 review). A result belongs to the SERIES instead: its date falls within the
// festival's dates and its Hendon Mob series name names the same festival. Matched at read time — nothing to backfill,
// and a festival whose dates change is matched again.

const STOP = new Set([
  "poker", "series", "festival", "tour", "the", "of", "and", "de", "by", "ft", "event", "events", "live",
]);

/** Distinctive lowercase tokens: no stop words, no years, no 1-char tokens. */
export function seriesTokens(s: string | null | undefined): string[] {
  if (!s) return [];
  return [...new Set(
    s.toLowerCase()
      .normalize("NFKD").replace(/[̀-ͯ]/g, "")
      .split(/[^a-z0-9а-яё]+/)
      .filter((t) => t.length > 1 && !STOP.has(t) && !/^(19|20)\d\d$/.test(t)),
  )];
}

/** «north» ~ «northern», «champ» ~ «championship»: equal, or one is a ≥4-char prefix of the other. */
const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 4 && (a.startsWith(b) || b.startsWith(a)));

/**
 * Hendon Mob writes «<Tour> - <Festival>, <City>» («World Series of Poker - WSOP Paradise 2026, Nassau»): the
 * festival part is what we compare; the tour name and the city would match unrelated festivals of the same tour/city.
 */
export function hmFestivalPart(seriesName: string): string {
  const dash = seriesName.lastIndexOf(" - ");
  const tail = dash >= 0 ? seriesName.slice(dash + 3) : seriesName;
  const comma = tail.lastIndexOf(",");
  return comma > 0 ? tail.slice(0, comma) : tail;
}

export type SeriesFestival = { nameEn: string; series: string | null; location: string | null };

/** Share of tokens two names have in common, over the longer one — 1 = same set. */
export const MATCH_MIN = 0.6;

/**
 * Does a Hendon Mob series name name this festival? Tokens of the festival part vs the festival's name (+ its tour,
 * e.g. «RPT»), city tokens dropped on both sides. «WPT Venetian Las Vegas Fall Championship» is not «WPT World
 * Championship» (2 of 4), «Triton One Northern Cyprus» is not «Triton Super High Roller Series North Cyprus» (3 of 6).
 */
export function seriesMatches(seriesName: string | null | undefined, f: SeriesFestival): boolean {
  if (!seriesName) return false;
  const city = seriesTokens(f.location);
  const notCity = (t: string) => !city.some((c) => same(c, t));
  const result = seriesTokens(hmFestivalPart(seriesName)).filter(notCity);
  const name = seriesTokens(f.nameEn).filter(notCity);
  if (!result.length || !name.length) return false;
  // the tour abbreviation («RPT», «EPT») counts when the result names it, never against the score
  const tour = seriesTokens(f.series).filter((t) => notCity(t) && !name.some((n) => same(n, t)));
  const fest = [...name, ...tour.filter((t) => result.some((r) => same(r, t)))];
  const common = fest.filter((t) => result.some((r) => same(r, t))).length;
  return common / Math.max(fest.length, result.length) >= MATCH_MIN;
}

const DAY = 24 * 60 * 60 * 1000;

/** Dates a result of this festival may carry: a day before the start (time zones) to two days after the end. */
export function seriesWindow(f: { startDate: Date | null; endDate: Date | null }, lastEventStart: Date | null): { from: Date; to: Date } | null {
  if (!f.startDate) return null;
  const end = f.endDate ?? lastEventStart ?? new Date(f.startDate.getTime() + 21 * DAY);
  return { from: new Date(f.startDate.getTime() - DAY), to: new Date(end.getTime() + 2 * DAY) };
}
