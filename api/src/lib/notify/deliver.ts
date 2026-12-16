// api/src/lib/notify/deliver.ts — send one message to one user through every usable channel (the dispatcher and
// POST /me/notifications/test). Usable = the server has the channel's env, the user's switch is on, and the user has
// somewhere to send it (a Telegram id / a push device). A blocked bot turns the user's Telegram switch off; gone
// devices are deleted — in the DB and in the passed user object, so the caller's later sends skip them.
import { prisma } from "../prisma";
import { telegramBotToken } from "../telegram/verify";
import { vapidConfig } from "./config";
import { sendTelegram, type Message } from "./telegram";
import { sendPush } from "./push";

export const DELIVERY_SELECT = {
  id: true,
  telegramId: true,
  notificationSettings: { select: { telegram: true, push: true } },
  pushSubscriptions: { select: { id: true, endpoint: true, p256dh: true, auth: true } },
} as const;

export type DeliveryUser = {
  id: string;
  telegramId: string | null;
  notificationSettings: { telegram: boolean; push: boolean } | null;
  pushSubscriptions: { id: string; endpoint: string; p256dh: string; auth: string }[];
};

/** What usableChannels needs to know about a user (enqueue selects REACH_SELECT; DeliveryUser fits too). */
export type Reachable = {
  telegramId: string | null;
  notificationSettings: { telegram: boolean; push: boolean } | null;
  pushSubscriptions: unknown[];
};
/** Enough to decide reachability: one device tells «has push» (enqueue checks every follower). */
export const REACH_SELECT = {
  telegramId: true,
  notificationSettings: { select: { telegram: true, push: true } },
  pushSubscriptions: { select: { id: true }, take: 1 },
} as const;

/**
 * The one rule for «can this user get a notification now», per channel: the server has the channel's env, the user's
 * switch is on (no settings row = on), and there is somewhere to send it. deliver() sends through exactly these;
 * enqueue() queues only users with at least one.
 */
export function usableChannels(u: Reachable): { telegram: boolean; push: boolean } {
  return {
    telegram: !!telegramBotToken() && !!u.telegramId && (u.notificationSettings?.telegram ?? true),
    push: !!vapidConfig() && u.pushSubscriptions.length > 0 && (u.notificationSettings?.push ?? true),
  };
}
export const reachable = (u: Reachable): boolean => {
  const c = usableChannels(u);
  return c.telegram || c.push;
};

/** off = not usable (nothing tried); blocked = the bot is blocked / every device is gone (no point retrying). */
export type ChannelResult = "ok" | "off" | "blocked" | "error";
/** pushError: the push service's answer when push failed («403: …»), for the test send. */
export type Delivery = { telegram: ChannelResult; push: ChannelResult; pushError?: string };

export async function deliver(u: DeliveryUser, m: Message, now = new Date()): Promise<Delivery> {
  const out: Delivery = { telegram: "off", push: "off" };
  const token = telegramBotToken();
  if (token && u.telegramId && usableChannels(u).telegram) {
    out.telegram = await sendTelegram(token, u.telegramId, m);
    if (out.telegram === "blocked") {
      const data = { telegram: false, telegramBlockedAt: now };
      await prisma.notificationSettings.upsert({ where: { userId: u.id }, create: { userId: u.id, ...data }, update: data });
      u.notificationSettings = { ...(u.notificationSettings ?? { push: true }), telegram: false };
    }
  }
  const vapid = vapidConfig();
  if (vapid && usableChannels(u).push) {
    const r = await sendPush(u.pushSubscriptions, m, vapid);
    if (r.gone.length) {
      await prisma.pushSubscription.deleteMany({ where: { id: { in: r.gone } } });
      u.pushSubscriptions = u.pushSubscriptions.filter((d) => !r.gone.includes(d.id));
    }
    out.push = r.sent > 0 ? "ok" : r.failed > 0 ? "error" : "blocked";
    if (out.push === "error" && r.error) out.pushError = r.error;
  }
  return out;
}

/** Channels that delivered, in a fixed order. */
export const deliveredChannels = (d: Delivery): string[] => (["telegram", "push"] as const).filter((c) => d[c] === "ok");
