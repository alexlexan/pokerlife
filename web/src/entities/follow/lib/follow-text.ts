// web/src/entities/follow/lib/follow-text.ts — a «Подписки» card's kind line and meta line, as keys of "me.subscriptions".
import type { FollowItem } from "@/types/api";
import { PLATFORM_NAME } from "@/lib/derive";
import { formatMoney } from "@/lib/format";

export type FollowText = { key: string; values?: Record<string, string | number> };

/** Activity older than this is not worth a line. */
export const RECENT_DAYS = 30;

const DAY = 86_400_000;

/** Midnight (as a UTC timestamp) of the calendar day `t` falls on in `timeZone`. */
const dayStart = (t: number, timeZone: string) =>
  Date.parse(`${new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t)}T00:00:00Z`);

/** Calendar days from `iso` to `now` in `timeZone`: 0 = same day, 1 = yesterday. */
export const daysAgo = (iso: string, now: number, timeZone: string): number =>
  Math.max(0, Math.round((dayStart(now, timeZone) - dayStart(Date.parse(iso), timeZone)) / DAY));

const ago = (prefix: "post" | "wasLive", iso: string | null, now: number | null, timeZone: string): FollowText | null => {
  if (!iso || now === null) return null;
  const days = daysAgo(iso, now, timeZone);
  if (days > RECENT_DAYS) return null;
  if (days === 0) return { key: `meta.${prefix}Today` };
  if (days === 1) return { key: `meta.${prefix}Yesterday` };
  return { key: `meta.${prefix}Days`, values: { count: days } };
};

const present = (t: FollowText | null): t is FollowText => t !== null;

/** «Игрок» / «Игрок · Стример» / «Стример · Twitch» / «Медиа». */
export const followEyebrow = (item: FollowItem): FollowText => {
  if (item.kind === "MEDIA") return { key: "kind.media" };
  if (item.kind === "STREAMER") {
    return item.platform ? { key: "kind.streamerOn", values: { platform: PLATFORM_NAME[item.platform] } } : { key: "kind.streamer" };
  }
  return { key: item.hasStream ? "kind.playerStreamer" : "kind.player" };
};

type MetaContext = { now: number | null; timeZone: string; locale: string };

/**
 * The meta line's parts (the card joins them with « · »): a bell that is off says only that; live says viewers;
 * otherwise a player shows prize + newest post, a streamer when they were last live, a media its newest post.
 * `now` is null before mount (useNow): no relative parts then.
 */
export const followMeta = (item: FollowItem, { now, timeZone, locale }: MetaContext): FollowText[] => {
  if (item.id !== null && !item.notify) return [{ key: "meta.notifyOff" }];
  if (item.live) return [item.live.viewers != null ? { key: "meta.liveViewers", values: { count: item.live.viewers } } : { key: "meta.live" }];
  if (item.kind === "STREAMER") return [ago("wasLive", item.lastLiveAt, now, timeZone)].filter(present);
  const prize: FollowText | null =
    item.kind === "PLAYER" && item.prizeTotal ? { key: "meta.prize", values: { amount: formatMoney(item.prizeTotal, "USD", locale, true) } } : null;
  return [prize, ago("post", item.lastPostAt, now, timeZone)].filter(present);
};
