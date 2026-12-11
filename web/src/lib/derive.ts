import type { Festival, Player, PlayerResult, Post, Stream } from "@/types/api";
import { TIME_ZONE } from "@/i18n/routing";
import { intlLocale } from "@/lib/format";

/** Text fields of a full post (`text`) or of a list summary (`excerpt`). */
type PostTexts = {
  text?: string | null;
  textEn?: string | null;
  excerpt?: string | null;
  excerptEn?: string | null;
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const ts = (d: string | null) => (d ? Date.parse(d) : NaN);

/** Name in the page language: Russian when there is one, else English. */
export function localName(p: { nameEn: string; nameRu?: string | null }, locale: string): string {
  return (locale === "ru" && p.nameRu) || p.nameEn;
}

// ── players ──────────────────────────────────────────────
export function rankByEarnings(players: Player[]): Player[] {
  return [...players].sort((a, b) => (b.totalLive ?? -1) - (a.totalLive ?? -1));
}

// ── streams ──────────────────────────────────────────────
export function liveStreamsByViewers(streams: Stream[]): Stream[] {
  return streams.filter((s) => s.isLive).sort((a, b) => (b.viewerCount ?? 0) - (a.viewerCount ?? 0));
}

export function topLiveStream(streams: Stream[]): Stream | null {
  return liveStreamsByViewers(streams)[0] ?? null;
}

export function livePlayerSlugs(streams: Stream[]): Set<string> {
  return new Set(streams.filter((s) => s.isLive && s.player).map((s) => s.player!.slug));
}

export const PLATFORM_NAME: Record<Stream["platform"], string> = { TWITCH: "Twitch", YOUTUBE: "YouTube" };

/** Our stream page. */
export function streamUrl(stream: Pick<Stream, "slug">): string {
  return `/streams/${stream.slug}`;
}

/** The channel on its platform («Открыть на Twitch/YouTube»): YouTube by UC… id, else by @handle. */
export function platformUrl(stream: Pick<Stream, "platform" | "channelId" | "handle">): string {
  if (stream.platform === "TWITCH") return `https://www.twitch.tv/${stream.channelId}`;
  if (stream.channelId.startsWith("UC")) return `https://www.youtube.com/channel/${stream.channelId}`;
  const handle = stream.handle ?? stream.channelId.replace(/^handle:/, "");
  return `https://www.youtube.com/@${handle.replace(/^@/, "")}`;
}

const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/i;

/**
 * A player's raw `twitchChannel` / `youtubeChannel` field → an absolute channel URL on that platform, or null.
 * Accepts what the API accepts (a channel link, a bare Twitch login, `@handle`, `UC…`); anything else is dropped,
 * so a profile never renders a relative or foreign href.
 */
export function normalizeChannelUrl(platform: Stream["platform"], raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  if (platform === "TWITCH" && TWITCH_LOGIN.test(v)) return `https://www.twitch.tv/${v.toLowerCase()}`;
  if (platform === "YOUTUBE" && /^UC[\w-]+$/.test(v)) return `https://www.youtube.com/channel/${v}`;
  if (platform === "YOUTUBE" && /^@[\w.-]{3,30}$/.test(v)) return `https://www.youtube.com/${v}`;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const first = url.pathname.split("/").filter(Boolean)[0] ?? "";
  if (platform === "TWITCH" && host === "twitch.tv" && TWITCH_LOGIN.test(first)) return `https://www.twitch.tv/${first.toLowerCase()}`;
  if (platform === "YOUTUBE" && host === "youtube.com" && first) return `https://www.youtube.com${url.pathname}`;
  return null;
}

/** A player's channel link: their tracked stream on that platform (platformUrl), else the profile field normalised. */
export function playerChannelUrl(
  platform: Stream["platform"],
  streams: (Pick<Stream, "platform" | "channelId" | "handle"> & { kind?: Stream["kind"] })[],
  field: string | null | undefined,
): string | null {
  if (!field?.trim()) return null;
  const on = streams.filter((s) => s.platform === platform);
  const tracked = on.find((s) => s.kind === "PLAYER") ?? on[0];
  return tracked ? platformUrl(tracked) : normalizeChannelUrl(platform, field);
}

/** Short display form of the channel link: "twitch.tv/x", "youtube.com/@x" (the handle when known). */
export function platformLabel(stream: Pick<Stream, "platform" | "channelId" | "handle">): string {
  if (stream.platform === "YOUTUBE" && stream.handle) return `youtube.com/@${stream.handle.replace(/^@/, "")}`;
  return platformUrl(stream).replace(/^https:\/\/(www\.)?/, "");
}

/** Hosts for the Twitch embed's `parent`: every host the page is served from, deduplicated. */
export function twitchParents(envHosts: string | undefined, current?: string): string[] {
  const hosts = (envHosts ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  if (current) hosts.push(current.toLowerCase());
  return [...new Set(hosts)];
}

/** Embed URL of a live stream; null when it cannot be embedded (offline, or YouTube without a video id). */
export function embedSrc(stream: Pick<Stream, "platform" | "channelId" | "videoId" | "isLive">, parents: string[]): string | null {
  if (!stream.isLive) return null;
  if (stream.platform === "YOUTUBE") {
    return stream.videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(stream.videoId)}?autoplay=1&mute=1` : null;
  }
  if (!parents.length) return null;
  const params = new URLSearchParams({ channel: stream.channelId, autoplay: "true", muted: "true" });
  for (const p of parents) params.append("parent", p);
  return `https://player.twitch.tv/?${params}`;
}

/** How long a stream has been live: whole hours and minutes (null without a start time). */
export function liveDuration(startedAt: string | null, now: number): { hours: number; minutes: number } | null {
  const start = ts(startedAt);
  if (Number.isNaN(start)) return null;
  const m = Math.max(0, Math.floor((now - start) / MINUTE));
  return { hours: Math.floor(m / 60), minutes: m % 60 };
}

// ── festivals / events ───────────────────────────────────
/** The venue zone of a festival; the API derives statuses in Moscow time without one (api/src/lib/phase.ts). */
const venueZone = (tz: string | null | undefined) => tz || TIME_ZONE;

/**
 * Day index (days since epoch) of a stored festival/event date in the venue zone, the API's rule: exactly
 * 00:00 UTC is a date-only value (its UTC day); any other value is an instant read in the venue zone.
 */
function dayIndexIn(at: number, tz: string | null | undefined): number {
  if (at % DAY === 0) return at / DAY;
  return Date.parse(dayKeyIn(new Date(at).toISOString(), venueZone(tz)) + "T00:00:00Z") / DAY;
}

/** Today's day index in the venue zone. */
const todayIn = (now: number, tz: string | null | undefined) =>
  Date.parse(dayKeyIn(new Date(now).toISOString(), venueZone(tz)) + "T00:00:00Z") / DAY;

/** Days ahead an upcoming series still competes with running ones for the home tile. */
const HOME_FESTIVAL_HORIZON_DAYS = 14;

/** A series' size in USD (home tile, featured series): the bigger of its guarantee and its prize pool so far. */
const festivalWeightUsd = (f: Festival) => Math.max(f.guaranteeUsd ?? 0, f.prizePool ?? 0);

/** Festivals biggest first by guarantee / prize pool in USD; equal or unknown size keeps the given order. */
export function biggestFirst(festivals: Festival[]): Festival[] {
  return [...festivals].sort((a, b) => festivalWeightUsd(b) - festivalWeightUsd(a));
}

/**
 * The home page's festival tile: among festivals not finished (API status) and not over by their dates, those
 * running now or starting within HOME_FESTIVAL_HORIZON_DAYS, the biggest by guarantee / prize pool in USD; on equal
 * size (or none known) the one whose start day is closest to today, and on a tie the one still to start. With no
 * candidate in the horizon, the soonest one.
 */
export function homeFestival(festivals: Festival[], now: number): Festival | null {
  const live = festivals.flatMap((f) => {
    if (f.status === "FINISHED" || !f.startDate || !festivalPhase(f, now)) return [];
    const start = dayIndexIn(ts(f.startDate), f.timezone) - todayIn(now, f.timezone);
    return [{ f, distance: Math.abs(start), upcoming: start >= 0, soon: start <= HOME_FESTIVAL_HORIZON_DAYS, weight: festivalWeightUsd(f) }];
  });
  type C = (typeof live)[number];
  const nearer = (a: C, b: C) => a.distance < b.distance || (a.distance === b.distance && a.upcoming && !b.upcoming);
  const pool = live.some((c) => c.soon) ? live.filter((c) => c.soon) : live;
  let best: C | null = null;
  for (const c of pool) {
    if (!best || c.weight > best.weight || (c.weight === best.weight && nearer(c, best))) best = c;
  }
  return best?.f ?? null;
}

/** UTC offset (ms) of `tz` at instant `at`. */
function zoneOffset(tz: string, at: number): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
    }).formatToParts(new Date(at)).map((p) => [p.type, Number(p.value)]),
  );
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(at / 1000) * 1000;
}

/**
 * What the festival countdown counts down to (ISO): the first event's start when it has a time, else
 * midnight of the festival's start day in the venue zone. Null without a start date.
 */
export function countdownTarget(f: {
  startDate: string | null;
  timezone?: string | null;
  events: { startDate: string | null }[];
}): string | null {
  const first = f.events
    .map((e) => ts(e.startDate))
    .filter((t) => !Number.isNaN(t))
    .sort((a, b) => a - b)[0];
  if (first !== undefined && first % DAY !== 0) return new Date(first).toISOString();
  const start = ts(f.startDate);
  if (Number.isNaN(start)) return null;
  const tz = venueZone(f.timezone);
  const midnightUtc = dayIndexIn(start, tz) * DAY;
  // Two passes settle the offset across a DST switch on that day.
  let at = midnightUtc - zoneOffset(tz, midnightUtc);
  at = midnightUtc - zoneOffset(tz, at);
  return new Date(at).toISOString();
}

export function countdownParts(target: string | Date, now: number) {
  const diff = Math.max(0, new Date(target).getTime() - now);
  return {
    days: Math.floor(diff / DAY),
    hours: Math.floor((diff % DAY) / HOUR),
    minutes: Math.floor((diff % HOUR) / MINUTE),
  };
}

export interface MonthGroup {
  key: string;
  label: string;
  items: Festival[];
}

export function groupFestivalsByMonth(festivals: Festival[], locale: string): MonthGroup[] {
  const groups = new Map<string, MonthGroup>();
  for (const f of festivals) {
    const d = f.startDate ? new Date(f.startDate) : null;
    const key = d ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}` : "tbd";
    if (!groups.has(key)) {
      let label = "—";
      if (d) {
        label = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric", timeZone: "UTC" })
          .format(d)
          .replace(/\s?г\.$/, "");
        label = label[0].toUpperCase() + label.slice(1);
      }
      groups.set(key, { key, label, items: [] });
    }
    groups.get(key)!.items.push(f);
  }
  return [...groups.values()].sort((a, b) => (a.key === "tbd" ? 1 : b.key === "tbd" ? -1 : a.key.localeCompare(b.key)));
}

export interface DayGroup<T> {
  /** UTC day, YYYY-MM-DD; "" for events without a date */
  key: string;
  items: T[];
}

/**
 * Group schedule rows by UTC calendar day (dates are stored as local wall-clock time tagged UTC),
 * days ascending, undated rows last. Order inside a day is kept.
 */
/** "YYYY-MM-DD" of an instant in a timezone. */
export function dayKeyIn(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

/** Date-only values are stored as 00:00 UTC: their day is the UTC day, whatever the venue's zone. */
const isDateOnly = (d: Date) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;

/** Events grouped by the venue's local day, ascending; undated last; order inside a day kept. */
export function groupEventsByDay<T extends { startDate: string | null }>(events: T[], timeZone = "UTC"): DayGroup<T>[] {
  const map = new Map<string, T[]>();
  for (const e of events) {
    const key = !e.startDate ? "" : isDateOnly(new Date(e.startDate)) ? e.startDate.slice(0, 10) : dayKeyIn(e.startDate, timeZone);
    map.set(key, [...(map.get(key) ?? []), e]);
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)))
    .map(([key, items]) => ({ key, items }));
}

/** Results grouped by event id, in the order of `eventIds` (the schedule); events without results are dropped. */
export function groupResultsByEvent<T extends { eventId: string | null }>(
  results: T[],
  eventIds: string[],
): { eventId: string; items: T[] }[] {
  return eventIds
    .map((eventId) => ({ eventId, items: results.filter((r) => r.eventId === eventId) }))
    .filter((g) => g.items.length > 0);
}

/** "HH:MM" in the venue's zone; "" without a date or for a date-only value (stored as 00:00 UTC = time unknown). */
export function formatEventTime(iso: string | null, timeZone = "UTC"): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isDateOnly(d)) return "";
  return new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}

/** "UTC+3" / "UTC−8" for a zone at a given moment (DST-aware). */
export function utcOffsetLabel(timeZone: string, at: Date = new Date()): string {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "shortOffset" })
    .formatToParts(at).find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const label = name.replace("GMT", "UTC").replace("-", "−");
  return label === "UTC" ? "UTC+0" : label;
}

// "(Day 1A)", "(Final Day)", "- Your Stack ➡ (Day 1A Or 1B)" — day/flight info that sources glue to the name
const FLIGHT_TAIL_RE = /\s*(?:[-–—]\s*your stack\b.*|\((?:day|stage)\s+[^)]*\)|\(final day\)|\((?:day\s+)?\d+[a-z]?\))\s*$/i;

/** Tournament name without the glued day/flight tail: "RPT Main Event (Day 1A) 9-Max" → "RPT Main Event 9-Max". */
export function eventBaseName(name: string): string {
  let n = name.replace(/\s*\((?:day|stage)\s+[^)]*\)|\s*\(final day\)/gi, "").replace(/\s*[-–—]\s*your stack\b.*$/i, "");
  while (FLIGHT_TAIL_RE.test(n)) n = n.replace(FLIGHT_TAIL_RE, "");
  return n.replace(/\s{2,}/g, " ").trim() || name;
}

/** Flight for display: "Day 1A" / "1A" → "1A", "Final Day" / "Final" → "final"; null when unknown. */
export function eventFlight(e: { nameEn: string; flight: string | null }): string | null {
  const raw = e.flight ?? e.nameEn.match(/\((?:day\s+)?(\d+[a-z]?|final day)[^)]*\)/i)?.[1] ?? null;
  if (!raw) return null;
  if (/final/i.test(raw)) return "final";
  return raw.replace(/^day\s*/i, "").trim() || null;
}

const MAIN_EVENT_RE = /\bmain event\b|high\s?rollers?\b|super high/i;
const NOT_MAIN_RE = /satellite|ticket to|\bmini\b|mega sat|qualifier/i;

/** Main events of a schedule: Main Event / High Roller (not satellites or minis) or the biggest guarantee. */
export function mainEventIds<T extends { id: string; nameEn: string; guarantee: number | null }>(events: T[]): Set<string> {
  const top = Math.max(-Infinity, ...events.map((e) => e.guarantee ?? -Infinity));
  return new Set(
    events
      .filter((e) => !NOT_MAIN_RE.test(e.nameEn) && (MAIN_EVENT_RE.test(e.nameEn) || (e.guarantee != null && e.guarantee === top)))
      .map((e) => e.id),
  );
}

export function festivalMinBuyIn(f: Festival): { amount: number; currency: string } | null {
  const priced = f.events.filter((e) => e.buyIn != null).sort((a, b) => a.buyIn! - b.buyIn!);
  return priced[0] ? { amount: priced[0].buyIn!, currency: priced[0].currency ?? "USD" } : null;
}

export function festivalDayProgress(f: Festival, now: number): { day: number; total: number } | null {
  const start = ts(f.startDate);
  const end = ts(f.endDate);
  if (Number.isNaN(start) || Number.isNaN(end) || now < start || now > end + DAY) return null;
  return { day: Math.floor((now - start) / DAY) + 1, total: Math.round((end - start) / DAY) + 1 };
}

/**
 * Where a festival is relative to today in the venue zone (same day rule as the API's status): starts today,
 * starts in N days, or running (day X of Y). Null without a start date or once it is over.
 */
export function festivalPhase(
  f: Pick<Festival, "startDate" | "endDate"> & { timezone?: string | null },
  now: number,
): { kind: "today" } | { kind: "in"; days: number } | { kind: "running"; day: number; total: number } | null {
  const startAt = ts(f.startDate);
  if (Number.isNaN(startAt)) return null;
  const today = todayIn(now, f.timezone);
  const start = dayIndexIn(startAt, f.timezone);
  if (start > today) return { kind: "in", days: start - today };
  if (start === today) return { kind: "today" };
  const endAt = ts(f.endDate);
  const end = Number.isNaN(endAt) ? start : dayIndexIn(endAt, f.timezone);
  if (end < today) return null;
  return { kind: "running", day: today - start + 1, total: end - start + 1 };
}

/**
 * The big number of a festival: its guarantee, else the biggest event guarantee, else the cheapest buy-in.
 * Amounts are in their own currency (the festival's guaranteeCurrency or the event's).
 */
export function festivalHeadline(
  f: Festival,
): { kind: "guarantee" | "topGuarantee" | "buyIn"; amount: number; currency: string } | null {
  if (f.guarantee != null && f.guarantee > 0) {
    return { kind: "guarantee", amount: f.guarantee, currency: f.guaranteeCurrency ?? festivalMinBuyIn(f)?.currency ?? "USD" };
  }
  const top = f.events
    .filter((e) => e.guarantee != null && e.guarantee > 0)
    .sort((a, b) => b.guarantee! - a.guarantee!)[0];
  if (top) return { kind: "topGuarantee", amount: top.guarantee!, currency: top.currency ?? "USD" };
  const buyIn = festivalMinBuyIn(f);
  return buyIn ? { kind: "buyIn", ...buyIn } : null;
}

/**
 * A Hendon Mob series name shortened for a one-line caption: the city after the last comma goes, «Brand - Sub» keeps
 * the sub-series ("European Poker Tour - EPT Paris, Paris" → "EPT Paris"), Triton drops its long tagline
 * ("Triton Poker Super High Roller Series Northern Cyprus, Kyrenia" → "Triton Northern Cyprus").
 */
export function shortSeriesName(name: string): string {
  let n = name.includes(",") ? name.slice(0, name.lastIndexOf(",")) : name;
  const dash = n.lastIndexOf(" - ");
  if (dash > 0 && n.length - dash - 3 >= 3) n = n.slice(dash + 3);
  n = n.replace(/\bPoker Super High Roller Series\b/i, "").replace(/\s{2,}/g, " ").trim();
  return n || name;
}

export function slugGradient(slug: string): string {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = h % 360;
  const x = 20 + (h % 60);
  return (
    `radial-gradient(120% 90% at ${x}% 0%, color-mix(in srgb, var(--live) 45%, transparent), transparent 60%), ` +
    `linear-gradient(${angle}deg, color-mix(in srgb, var(--accent-brand) 70%, #0A0910), #0A0910)`
  );
}

// ── results ──────────────────────────────────────────────
/** Prize in USD for sums and comparisons (the API's prizeUsd; a prize in an unknown currency counts as 0). */
const prizeInUsd = (r: PlayerResult): number => r.prizeUsd ?? 0;

/** Yearly live earnings, in USD. */
export function earningsByYear(results: PlayerResult[]): { year: number; total: number }[] {
  const byYear = new Map<number, number>();
  for (const r of results) {
    if (!r.date || r.online) continue;
    const year = new Date(r.date).getUTCFullYear();
    byYear.set(year, (byYear.get(year) ?? 0) + prizeInUsd(r));
  }
  return [...byYear.entries()].sort(([a], [b]) => a - b).map(([year, total]) => ({ year, total }));
}

export function finalTables(results: PlayerResult[]): number {
  return results.filter((r) => !r.online && r.position != null && r.position >= 1 && r.position <= 9).length;
}

export function bestResult(results: PlayerResult[]): PlayerResult | null {
  return results.reduce<PlayerResult | null>((best, r) => (!r.online && prizeInUsd(r) > (best ? prizeInUsd(best) : 0) ? r : best), null);
}

// ── posts ────────────────────────────────────────────────
function stripMarkdown(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/[*_`~]/g, "")
    .trim();
}

export const isVideoUrl = (url: string) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

/**
 * Post body in the page locale: the English translation on /en when there is one, else the original.
 * A list summary has only excerpts (already in the requested language when the list was fetched with `?lang`).
 */
export function postText(post: PostTexts, locale: string): string | null {
  if (post.text !== undefined) return (locale === "en" && post.textEn) || post.text;
  return (locale === "en" && post.excerptEn) || post.excerpt || null;
}

/** Who the post is from: the player (Russian name on ru), else the media source, else the site. */
/** Avatar of our own posts (no player, no media source): the PokerLife logo. */
export const SITE_AVATAR = "/icons/icon-192.png";

/** Who the post is from, as an image: the player's photo, else the media source's avatar, else our logo. */
export function postSourceAvatar(post: Pick<Post, "player" | "mediaSource">): string | null {
  if (post.player) return post.player.photoUrl ?? null;
  if (post.mediaSource) return post.mediaSource.avatarUrl ?? null;
  return SITE_AVATAR;
}

export function postSourceName(post: Pick<Post, "player" | "mediaSource">, locale: string): string {
  if (post.player) return localName(post.player, locale);
  return post.mediaSource?.name ?? "PokerLife";
}

/** A first line longer than this is treated as a paragraph, not a headline. */
const TITLE_MAX = 90;

/**
 * Legacy headline of an undecided TG post (no title, `untitled` false — published before the moderator chose one):
 * the first line, only when it is short (≤ 90 chars) AND more text follows. Otherwise the post has no headline.
 */
export function postTitleAndExcerpt(text: string | null): { title: string; excerpt: string } {
  const lines = (text ?? "").split("\n").map(stripMarkdown).filter(Boolean);
  const first = lines[0] ?? "";
  if (lines.length >= 2 && first.length <= TITLE_MAX) return { title: first, excerpt: lines.slice(1).join(" ") };
  return { title: "", excerpt: lines.join(" ") };
}

type HeadlinePost = PostTexts & Partial<Pick<Post, "title" | "titleEn" | "untitled">>;

/**
 * Headline, card excerpt and full body for a post. `title: ""` = no headline: the text is a caption.
 * - an explicit title (WEB/DATA always; TG when the moderator chose one): headline + the WHOLE text as body;
 * - TG `untitled`: the moderator chose no headline;
 * - TG undecided (legacy): `postTitleAndExcerpt` — a short first line followed by more text is the headline.
 */
export function postHeadline(post: HeadlinePost, locale: string): { title: string; excerpt: string; body: string } {
  const text = postText(post, locale) ?? "";
  const whole = () => text.split("\n").map(stripMarkdown).filter(Boolean).join(" ");
  const explicit = (locale === "en" && post.titleEn) || post.title;
  if (explicit) return { title: explicit, excerpt: whole(), body: text.trim() };
  if (post.untitled) return { title: "", excerpt: whole(), body: text.trim() };
  const { title, excerpt } = postTitleAndExcerpt(text);
  if (!title) return { title: "", excerpt, body: text.trim() };
  const lines = text.split("\n");
  const first = lines.findIndex((l) => l.trim() !== "");
  return { title, excerpt, body: lines.slice(first + 1).join("\n").trim() };
}

/** Length of the text part of an untitled post's page title. */
const SEO_SNIPPET = 60;

/**
 * <title>/og:title of a post: its headline, or for a post without one «<author>: <first ~60 chars of the text>».
 */
export function postSeoTitle(post: HeadlinePost, source: string, locale: string): string {
  const { title, excerpt } = postHeadline(post, locale);
  if (title) return title;
  if (!excerpt) return source;
  const snippet = excerpt.length <= SEO_SNIPPET
    ? excerpt
    : `${excerpt.slice(0, SEO_SNIPPET + 1).replace(/\s+\S*$/, "").replace(/[\s,;:.\-–—]+$/, "") || excerpt.slice(0, SEO_SNIPPET)}…`;
  return `${source}: ${snippet}`;
}

// ── navigation ───────────────────────────────────────────
export function isNavActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

const CREDIT_LABEL = /^\s*(фото|photo|иллюстрация|illustration)\s*[:—–-]\s*/i;

/**
 * A post's image credit as data: the source and whether it is a photo or a generated illustration. Credits are
 * stored as the bare source («Triton Poker»); older ones carry a Russian/English label («Фото: Triton Poker»),
 * which is stripped so the page prints the label in its own language. `null` = nothing to show.
 */
export function parseCredit(credit: string | null | undefined): { kind: "photo" | "illustration"; source: string } | null {
  if (!credit) return null;
  const m = credit.match(CREDIT_LABEL);
  const source = (m ? credit.slice(m[0].length) : credit).trim();
  if (!source) return null;
  const kind = m && /^(иллюстрация|illustration)$/i.test(m[1]) ? "illustration" : "photo";
  return { kind, source };
}
