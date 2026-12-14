// api/src/jobs/notify-cron.ts — every minute: run the post/result scanners (lib/notify/detectors.ts), then send due
// outbox rows (Notification) through Telegram and browser push (lib/notify/deliver.ts). Notifications never break
// anything else: every step catches and logs.
import cron from "node-cron";
import { prisma } from "../lib/prisma";
import { scanPosts, scanResults } from "../lib/notify/detectors";
import { notifyConfigured } from "../lib/notify/config";
import { DELIVERY_SELECT, deliver, deliveredChannels, type DeliveryUser } from "../lib/notify/deliver";
import { SETTINGS_DEFAULTS, type Topic } from "../lib/notify/enqueue";
import { quietSendAfter, type QuietSettings } from "../lib/notify/quiet";
import { staleRowIds } from "../lib/notify/stale";
import type { NotificationKind } from "../generated/prisma/client";
import { streamsCronEnabled } from "./streams-cron";

const MIN = 60_000;
export const BATCH = 200;
export const MAX_ATTEMPTS = 5;
export const RETRY_MS = 5 * MIN;
/** Users sent to in parallel (one user's rows stay sequential). */
export const CONCURRENCY = 10;
/** A «в эфире» older than this is useless: dropped unsent. */
export const STREAM_LIVE_MAX_AGE_MS = 2 * 60 * MIN;
/** A run claims batch after batch until the outbox is drained or this much time is spent (the cron ticks every minute). */
export const RUN_BUDGET_MS = 50_000;
export const KEEP_MS = 30 * 24 * 60 * MIN;
const CLEANUP_EVERY_MS = 60 * MIN;

/** The block toggle checked again at send time (the user may have switched it off since the row was queued). */
const TOPIC_OF: Partial<Record<NotificationKind, Topic>> = { STREAM_LIVE: "streams", NEW_POST: "news", BIG_RESULT: "bigResults" };

let lastCleanup = 0;
/** For tests. */
export function resetNotifyState() {
  lastCleanup = 0;
}

async function step(name: string, fn: () => Promise<unknown>) {
  try {
    await fn();
  } catch (e) {
    console.error(`[notify] ${name} failed:`, e);
  }
}

type Claimed = { id: string; userId: string; kind: NotificationKind; dedupeKey: string; title: string; body: string | null; url: string; createdAt: Date };
type User = DeliveryUser & {
  notificationSettings: (DeliveryUser["notificationSettings"] & Partial<Record<Topic, boolean>> & QuietSettings) | null;
};

/**
 * Takes up to BATCH due rows and leases them for 10 min (sendAfter moves ahead), atomically: a parallel run (a second
 * instance, an overlapping tick) skips locked rows and never sees leased ones. A crash mid-send = retried after the lease.
 */
function claim(): Promise<Claimed[]> {
  return prisma.$queryRaw<Claimed[]>`
    UPDATE "Notification" SET "sendAfter" = now() + interval '10 minutes'
    WHERE id IN (
      SELECT id FROM "Notification"
      WHERE "sentAt" IS NULL AND "sendAfter" <= now() AND attempts < ${MAX_ATTEMPTS}
      ORDER BY (kind = 'STREAM_LIVE') DESC, "sendAfter" LIMIT ${BATCH} FOR UPDATE SKIP LOCKED
    )
    RETURNING id, "userId", kind, "dedupeKey", title, body, url, "createdAt"`;
}

async function pool<T>(items: T[], size: number, fn: (x: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) await fn(items[next++]);
  }));
}

/** One run: scanners, the hourly cleanup, then due rows BATCH at a time until none are left or RUN_BUDGET_MS is spent. */
export async function dispatch(): Promise<{ sent: number; retried: number }> {
  const started = Date.now();
  const stats = { sent: 0, retried: 0 };
  await step("post scan", scanPosts);
  await step("result scan", scanResults);
  const now = new Date();
  if (now.getTime() - lastCleanup >= CLEANUP_EVERY_MS) {
    lastCleanup = now.getTime();
    await step("cleanup", () => prisma.notification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_MS) } } }));
  }
  if (!notifyConfigured()) return stats;

  let total = 0;
  for (;;) {
    const rows = await claim();
    if (!rows.length) break;
    total += rows.length;
    await sendBatch(rows, stats);
    if (Date.now() - started >= RUN_BUDGET_MS) break;
  }
  if (stats.sent || stats.retried) console.log(`[notify] sent ${stats.sent}, retry ${stats.retried} of ${total}`);
  return stats;
}

/** Sends one claimed batch; counts into `stats`. */
async function sendBatch(rows: Claimed[], stats: { sent: number; retried: number }): Promise<void> {
  const now = new Date();
  const users = await prisma.user.findMany({
    where: { id: { in: [...new Set(rows.map((r) => r.userId))] } },
    select: {
      ...DELIVERY_SELECT,
      notificationSettings: {
        select: { telegram: true, push: true, streams: true, news: true, bigResults: true, quietFrom: true, quietTo: true, timezone: true },
      },
    },
  });
  const byId = new Map<string, User>(users.map((u) => [u.id, u]));
  // the post unpublished, the stream offline, the result deleted, unfollowed / bell off since it was queued
  const gone = await staleRowIds(rows);

  // per user, stream-live first, then oldest: one user's rows go one by one (deliver updates the user's dead channels)
  const live = (r: Claimed) => Number(r.kind === "STREAM_LIVE");
  const groups = new Map<string, Claimed[]>();
  for (const r of [...rows].sort((a, b) => live(b) - live(a))) groups.set(r.userId, [...(groups.get(r.userId) ?? []), r]);

  const send = async (r: Claimed) => {
    const u = byId.get(r.userId);
    const stale = gone.has(r.id) || (r.kind === "STREAM_LIVE" && now.getTime() - r.createdAt.getTime() > STREAM_LIVE_MAX_AGE_MS);
    const topic = TOPIC_OF[r.kind];
    const off = topic !== undefined && u?.notificationSettings?.[topic] === false;
    const quiet: QuietSettings = u?.notificationSettings ?? SETTINGS_DEFAULTS;
    if (u && !stale && !off) {
      // inside quiet hours now (a lease that ran out after a crash, or the user moved them): wait for their end
      const until = quietSendAfter(now, quiet);
      if (until > now) {
        await prisma.notification.update({ where: { id: r.id }, data: { sendAfter: until } });
        return;
      }
    }
    const d = u && !stale && !off ? await deliver(u, r, now) : null;
    const channels = d ? deliveredChannels(d) : [];
    if (d && !channels.length && (d.telegram === "error" || d.push === "error")) {
      // the retry time obeys quiet hours too: a 22:58 failure is not retried at 23:03
      const sendAfter = quietSendAfter(new Date(Date.now() + RETRY_MS), quiet);
      await prisma.notification.update({ where: { id: r.id }, data: { attempts: { increment: 1 }, sendAfter } });
      stats.retried++;
      return;
    }
    // delivered somewhere, or nowhere to deliver (switches off, no device, blocked, stale, target gone): done
    await prisma.notification.update({ where: { id: r.id }, data: { sentAt: now, channels } });
    if (channels.length) stats.sent++;
  };
  await pool([...groups.values()], CONCURRENCY, async (list) => {
    for (const r of list) await step(`row ${r.id}`, () => send(r));
  });
}

let running: Promise<void> | null = null;
let task: ReturnType<typeof cron.schedule> | null = null;

function tick(): Promise<void> {
  if (running) return running;
  running = dispatch()
    .then(() => undefined)
    .catch((e) => console.error("[notify] run failed:", e))
    .finally(() => {
      running = null;
    });
  return running;
}

/**
 * `NOTIFY_CRON` = off | false | 0 | no disables the dispatcher in this process (default on). Rows are claimed with
 * a lease (FOR UPDATE SKIP LOCKED), so a second instance would not double-send — it is simply not needed.
 */
export function startNotifyCron() {
  if (!streamsCronEnabled(process.env.NOTIFY_CRON)) {
    console.log("[notify] Cron disabled (NOTIFY_CRON=off)");
    return;
  }
  void tick();
  task = cron.schedule("* * * * *", () => void tick());
  console.log("[notify] Cron started (every 1 min)");
}

/** Graceful shutdown: no new runs; the one in progress finishes first. */
export async function stopNotifyCron(): Promise<void> {
  await task?.stop();
  task = null;
  await running;
}
