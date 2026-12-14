// api/src/routes/me-notifications.ts — the «Уведомления» card on /me: settings, followed targets with their bells,
// this browser's push subscription, a test send. Mounted inside routes/me.ts, behind its requireAuth.
// The per-subscription bell stays PATCH /subscriptions/:id {notify}.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { createRateLimiter } from "../lib/feedback";
import type { AuthRequest } from "../middleware/auth";
import {
  MEDIA_FACE, PLAYER_FACE, STREAM_FACE, mediaTarget, playerTarget, sortFollows, streamTarget, withLastPosts,
  type FollowItem, type FollowTarget, type PlayerFace,
} from "../lib/follows";
import { pushConfigured, telegramConfigured } from "../lib/notify/config";
import { SETTINGS_DEFAULTS } from "../lib/notify/enqueue";
import { validTimezone } from "../lib/notify/quiet";
import { absoluteUrl, normLocale, testText } from "../lib/notify/texts";
import { DELIVERY_SELECT, deliver } from "../lib/notify/deliver";
import {
  notificationSettingsPatchSchema, type myNotificationsSchema, type notificationTestSchema, type pushDevicesSchema,
} from "../contracts/notifications";

const router = Router();

const SETTINGS_COLS = {
  telegram: true, push: true, streams: true, news: true, bigResults: true, quietFrom: true, quietTo: true, timezone: true,
  telegramBlockedAt: true,
} as const;
const FOLLOWS_MAX = 500;

/** Newest live time over a player's channels (the «Стримы» rows show «был в эфире …» for players too). */
const playerLastLive = (p: PlayerFace): string | null => {
  const t = Math.max(0, ...p.streams.map((s) => s.lastLiveAt?.getTime() ?? 0));
  return t ? new Date(t).toISOString() : null;
};

async function loadDto(userId: string): Promise<z.infer<typeof myNotificationsSchema>> {
  const now = new Date();
  const [me, subs] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { telegramId: true, locale: true, notificationSettings: { select: SETTINGS_COLS }, _count: { select: { pushSubscriptions: true } } },
    }),
    prisma.subscription.findMany({
      where: { userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: FOLLOWS_MAX,
      select: {
        id: true, notify: true, createdAt: true,
        player: { select: PLAYER_FACE },
        stream: { select: { ...STREAM_FACE, player: { select: PLAYER_FACE } } },
        mediaSource: { select: MEDIA_FACE },
      },
    }),
  ]);
  const s = me.notificationSettings ?? SETTINGS_DEFAULTS;

  type Row = { item: FollowItem; createdAt: Date };
  const streams: Row[] = [];
  const news: Row[] = [];
  const seenPlayers = new Set(subs.flatMap((x) => (x.player ? [x.player.id] : [])));
  const row = (t: FollowTarget, x: { id: string; notify: boolean; createdAt: Date }): Row => ({ item: { ...t, id: x.id, notify: x.notify }, createdAt: x.createdAt });
  for (const x of subs) {
    if (x.player) {
      const t = playerTarget(x.player, now);
      news.push(row(t, x));
      if (x.player.streams.length) streams.push(row({ ...t, lastLiveAt: playerLastLive(x.player) }, x));
    } else if (x.stream?.player) {
      // a follow of a player's channel (made before the link): shown as the player, once
      if (seenPlayers.has(x.stream.player.id)) continue;
      seenPlayers.add(x.stream.player.id);
      streams.push(row({ ...playerTarget(x.stream.player, now), lastLiveAt: playerLastLive(x.stream.player) }, x));
    } else if (x.stream) streams.push(row(streamTarget(x.stream, now), x));
    else if (x.mediaSource) news.push(row(mediaTarget(x.mediaSource), x));
  }

  const ids = (kind: "PLAYER" | "MEDIA") => news.filter((r) => r.item.kind === kind).map((r) => r.item.targetId);
  const [byPlayerRows, byMediaRows] = await Promise.all([
    prisma.post.groupBy({ by: ["playerId"], where: { published: true, playerId: { in: ids("PLAYER") } }, _max: { createdAt: true } }),
    prisma.post.groupBy({ by: ["mediaSourceId"], where: { published: true, mediaSourceId: { in: ids("MEDIA") } }, _max: { createdAt: true } }),
  ]);
  const byPlayer = new Map<string, Date>();
  for (const g of byPlayerRows) if (g.playerId && g._max.createdAt) byPlayer.set(g.playerId, g._max.createdAt);
  const byMedia = new Map<string, Date>();
  for (const g of byMediaRows) if (g.mediaSourceId && g._max.createdAt) byMedia.set(g.mediaSourceId, g._max.createdAt);

  return {
    settings: {
      telegram: s.telegram, push: s.push, streams: s.streams, news: s.news, bigResults: s.bigResults,
      quietFrom: s.quietFrom, quietTo: s.quietTo, timezone: s.timezone, locale: normLocale(me.locale),
    },
    channels: {
      telegram: { available: telegramConfigured(), linked: me.telegramId !== null, blocked: s.telegramBlockedAt !== null },
      push: { available: pushConfigured(), devices: me._count.pushSubscriptions },
    },
    streams: sortFollows(streams),
    news: sortFollows(news.map((r) => ({ ...r, item: { ...r.item, ...withLastPosts(r.item, byPlayer, byMedia) } }))),
  };
}

// GET /me/notifications → MyNotifications
router.get("/notifications", asyncHandler(async (req: AuthRequest, res) => {
  res.json(await loadDto(req.userId!));
}));

const patchBody = notificationSettingsPatchSchema.refine((b) => b.timezone === undefined || validTimezone(b.timezone), {
  message: "unknown timezone", path: ["timezone"],
});

// PATCH /me/notifications {telegram?, push?, streams?, news?, bigResults?, quietFrom?, quietTo?, timezone?, locale?} → MyNotifications
router.patch("/notifications", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = patchBody.safeParse(req.body ?? {});
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    return;
  }
  const userId = req.userId!;
  const { locale, ...settings } = parsed.data;
  const data = { ...settings, ...(settings.telegram === true && { telegramBlockedAt: null }) };
  if (Object.keys(data).length) {
    await prisma.notificationSettings.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  }
  if (locale) await prisma.user.update({ where: { id: userId }, data: { locale } });
  res.json(await loadDto(userId));
}));

/**
 * Push services of the browsers (Chrome/Edge/Opera/Brave → FCM, Firefox → Mozilla autopush, Edge legacy → WNS,
 * Safari → Apple web push). web-push POSTs to the endpoint from the server, so only these exact hosts are accepted —
 * not every *.googleapis.com (no requests to arbitrary Google/AWS-hosted URLs). WNS hosts are per region: a suffix.
 */
const PUSH_HOSTS = new Set(["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"]);
const PUSH_HOST_SUFFIXES = [".notify.windows.com"];
export function pushEndpointAllowed(endpoint: string): boolean {
  try {
    const u = new URL(endpoint);
    const host = u.hostname.toLowerCase();
    return u.protocol === "https:" && !u.username && !u.password && !u.port &&
      (PUSH_HOSTS.has(host) || PUSH_HOST_SUFFIXES.some((h) => host.endsWith(h)));
  } catch {
    return false;
  }
}

const deviceBody = z.object({
  endpoint: z.string().max(2048).refine(pushEndpointAllowed, "not a browser push service URL"),
  keys: z.object({ p256dh: z.string().min(1).max(256), auth: z.string().min(1).max(64) }),
  locale: z.enum(["ru", "en"]).optional(),
});

/** Browsers per user: a new one pushes out the oldest. */
export const DEVICES_MAX = 10;

const devicesDto = async (userId: string): Promise<z.infer<typeof pushDevicesSchema>> => ({
  devices: await prisma.pushSubscription.count({ where: { userId } }),
});

// POST /me/push-subscriptions {endpoint, keys: {p256dh, auth}, locale?} → {devices}; the endpoint moves to this user;
// beyond DEVICES_MAX the oldest devices are dropped
router.post("/push-subscriptions", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = deviceBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "endpoint (a browser push service https URL), keys: {p256dh, auth}");
    return;
  }
  const userId = req.userId!;
  const { endpoint, keys, locale } = parsed.data;
  const ua = req.headers["user-agent"]?.slice(0, 300) ?? null;
  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent: ua },
    update: { userId, p256dh: keys.p256dh, auth: keys.auth, userAgent: ua },
  });
  const extra = await prisma.pushSubscription.findMany({
    where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], skip: DEVICES_MAX, select: { id: true },
  });
  if (extra.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: extra.map((d) => d.id) } } });
  if (locale) await prisma.user.update({ where: { id: userId }, data: { locale } });
  res.json(await devicesDto(userId));
}));

// DELETE /me/push-subscriptions {endpoint} → {devices}
router.delete("/push-subscriptions", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = z.object({ endpoint: z.string().min(1).max(2048) }).safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "endpoint required");
    return;
  }
  await prisma.pushSubscription.deleteMany({ where: { endpoint: parsed.data.endpoint, userId: req.userId! } });
  res.json(await devicesDto(req.userId!));
}));

/** One test send per user a minute. */
export const testLimiter = createRateLimiter({ limit: 1, windowMs: 60_000 });

// POST /me/notifications/test → {telegram, push}: "ok" | "off" | "blocked" | "error" per channel
router.post("/notifications/test", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  if (testLimiter.blocked(userId)) {
    sendError(res, 429, "too_many", "One test notification a minute");
    return;
  }
  testLimiter.hit(userId);
  const u = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { ...DELIVERY_SELECT, locale: true } });
  const locale = normLocale(u.locale);
  const body: z.infer<typeof notificationTestSchema> = await deliver(u, { ...testText(locale), url: absoluteUrl("/me", locale) });
  res.json(body);
}));

export default router;
