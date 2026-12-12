// web/src/widgets/notification-settings/lib/notify-text.ts — the «Уведомления» card's row meta and test-send line,
// as keys of "me.notifications".
import { daysAgo, type FollowText } from "@/entities/follow";
import { PLATFORM_NAME } from "@/lib/derive";
import type { FollowItem, NotificationTest } from "@/types/api";

/** Older activity is not worth a line. */
const RECENT_DAYS = 30;

export type NotifyList = "streams" | "news";

type MetaContext = { now: number | null; timeZone: string };

const KIND_KEY: Record<FollowItem["kind"], string> = { PLAYER: "meta.player", STREAMER: "meta.streamer", MEDIA: "meta.media" };

const ago = (prefix: "wasLive" | "post", iso: string | null, { now, timeZone }: MetaContext): FollowText | null => {
  if (!iso || now === null) return null;
  const days = daysAgo(iso, now, timeZone);
  if (days > RECENT_DAYS) return null;
  if (days === 0) return { key: `meta.${prefix}Today` };
  if (days === 1) return { key: `meta.${prefix}Yesterday` };
  return { key: `meta.${prefix}Days`, values: { count: days } };
};

/**
 * A row's meta parts (joined with « · »): «Twitch · в эфире сейчас», «Twitch · был 2 дня назад», «Игрок · пост вчера»,
 * «Медиа · уведомления выключены». Streams lead with the platform, news with the kind. `now` is null before mount.
 */
export const rowMeta = (item: FollowItem, list: NotifyList, ctx: MetaContext): FollowText[] => {
  const head: FollowText =
    list === "streams" && item.platform
      ? { key: "meta.platform", values: { platform: PLATFORM_NAME[item.platform] } }
      : { key: KIND_KEY[item.kind] };
  const tail: FollowText | null = !item.notify
    ? { key: "meta.notifyOff" }
    : item.live
      ? { key: "meta.liveNow" }
      : list === "streams"
        ? ago("wasLive", item.lastLiveAt, ctx)
        : ago("post", item.lastPostAt, ctx);
  return tail ? [head, tail] : [head];
};

type Translate = (key: string) => string;

/** «Telegram: отправлено · Браузер: выключено». */
export const testResultLine = (r: NotificationTest, t: Translate): string =>
  (["telegram", "push"] as const)
    .map((c) => {
      const line = `${t(`test.${c}`)}: ${t(`test.result.${r[c]}`)}`;
      return c === "push" && r.pushError ? `${line} (${r.pushError})` : line;
    })
    .join(" · ");
