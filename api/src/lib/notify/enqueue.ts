// api/src/lib/notify/enqueue.ts — detectors → the outbox (Notification rows), filtered by each user's block toggles
// and by having a usable channel (deliver.ts usableChannels), delayed past their quiet hours. One row per user and dedupeKey (createMany skipDuplicates on @@unique([userId, dedupeKey])).
import { prisma } from "../prisma";
import type { NotificationKind } from "../../generated/prisma/client";
import { notifyConfigured } from "./config";
import { quietSendAfter } from "./quiet";
import { REACH_SELECT, reachable } from "./deliver";
import { absoluteUrl, normLocale, type Locale } from "./texts";

export const SETTINGS_DEFAULTS = {
  telegram: true, push: true, streams: true, news: true, bigResults: true,
  quietFrom: 0, quietTo: 540, timezone: "Europe/Moscow", telegramBlockedAt: null as Date | null,
};

/** Rows per createMany (a popular player can have many followers). */
const CHUNK = 1000;

/** The block toggle a kind obeys (null = none, e.g. TEST). */
export type Topic = "streams" | "news" | "bigResults";

/** Text and site path for one locale. */
export type Build = (locale: Locale) => { title: string; body: string | null; path: string };

/** Distinct user ids of the subscriptions matching `where`. */
export async function followers(where: object): Promise<string[]> {
  const subs = await prisma.subscription.findMany({ where, select: { userId: true } });
  return [...new Set(subs.map((s) => s.userId))];
}

/** Queues one notification per user (after the topic filter); returns how many rows were written. */
export async function enqueue(o: {
  kind: NotificationKind; dedupeKey: string; userIds: string[]; topic: Topic | null; build: Build; now?: Date;
}): Promise<number> {
  const ids = [...new Set(o.userIds)];
  if (!ids.length || !notifyConfigured()) return 0;
  const now = o.now ?? new Date();
  const users = await prisma.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, locale: true, ...REACH_SELECT,
      notificationSettings: {
        select: { ...REACH_SELECT.notificationSettings.select, streams: true, news: true, bigResults: true, quietFrom: true, quietTo: true, timezone: true },
      },
    },
  });
  const built = new Map<Locale, ReturnType<Build>>();
  const textFor = (l: Locale) => {
    if (!built.has(l)) built.set(l, o.build(l));
    return built.get(l)!;
  };
  const data = users.flatMap((u) => {
    const s = u.notificationSettings ?? SETTINGS_DEFAULTS;
    if (o.topic && !s[o.topic]) return [];
    if (!reachable(u)) return []; // a row nobody can receive would only clog the dispatcher
    const locale = normLocale(u.locale);
    const t = textFor(locale);
    return [{
      userId: u.id, kind: o.kind, dedupeKey: o.dedupeKey, title: t.title, body: t.body,
      url: absoluteUrl(t.path, locale), sendAfter: quietSendAfter(now, s),
    }];
  });
  let count = 0;
  for (let i = 0; i < data.length; i += CHUNK) {
    count += (await prisma.notification.createMany({ data: data.slice(i, i + CHUNK), skipDuplicates: true })).count;
  }
  return count;
}
