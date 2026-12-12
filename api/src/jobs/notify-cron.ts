// api/src/jobs/notify-cron.ts — every minute: run the post/result scanners (lib/notify/detectors.ts), then send due
// outbox rows (Notification) through Telegram and browser push (lib/notify/deliver.ts). Notifications never break
// anything else: every step catches and logs.
import cron from "node-cron";
import { prisma } from "../lib/prisma";
import { scanPosts, scanResults } from "../lib/notify/detectors";
import { notifyConfigured } from "../lib/notify/config";
import { DELIVERY_SELECT, deliver, deliveredChannels, type DeliveryUser } from "../lib/notify/deliver";
import { streamsCronEnabled } from "./streams-cron";

const MIN = 60_000;
export const BATCH = 200;
export const MAX_ATTEMPTS = 5;
export const RETRY_MS = 5 * MIN;
/** A «в эфире» older than this is useless: dropped unsent. */
export const STREAM_LIVE_MAX_AGE_MS = 2 * 60 * MIN;
export const KEEP_MS = 30 * 24 * 60 * MIN;
const CLEANUP_EVERY_MS = 60 * MIN;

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

/** One run: scanners, the hourly cleanup, then up to BATCH due rows. */
export async function dispatch(): Promise<{ sent: number; retried: number }> {
  const stats = { sent: 0, retried: 0 };
  await step("post scan", scanPosts);
  await step("result scan", scanResults);
  const now = new Date();
  if (now.getTime() - lastCleanup >= CLEANUP_EVERY_MS) {
    lastCleanup = now.getTime();
    await step("cleanup", () => prisma.notification.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - KEEP_MS) } } }));
  }
  if (!notifyConfigured()) return stats;

  const rows = await prisma.notification.findMany({
    where: { sentAt: null, sendAfter: { lte: now }, attempts: { lt: MAX_ATTEMPTS } },
    orderBy: { sendAfter: "asc" },
    take: BATCH,
    select: { id: true, userId: true, kind: true, title: true, body: true, url: true, createdAt: true },
  });
  if (!rows.length) return stats;
  const users = await prisma.user.findMany({ where: { id: { in: [...new Set(rows.map((r) => r.userId))] } }, select: DELIVERY_SELECT });
  const byId = new Map<string, DeliveryUser>(users.map((u) => [u.id, u]));

  for (const r of rows) {
    await step(`row ${r.id}`, async () => {
      const u = byId.get(r.userId);
      const stale = r.kind === "STREAM_LIVE" && now.getTime() - r.createdAt.getTime() > STREAM_LIVE_MAX_AGE_MS;
      const d = u && !stale ? await deliver(u, r, now) : null;
      const channels = d ? deliveredChannels(d) : [];
      if (d && !channels.length && (d.telegram === "error" || d.push === "error")) {
        await prisma.notification.update({ where: { id: r.id }, data: { attempts: { increment: 1 }, sendAfter: new Date(now.getTime() + RETRY_MS) } });
        stats.retried++;
        return;
      }
      // delivered somewhere, or nowhere to deliver (switches off, no device, blocked, stale): done
      await prisma.notification.update({ where: { id: r.id }, data: { sentAt: now, channels } });
      if (channels.length) stats.sent++;
    });
  }
  if (stats.sent || stats.retried) console.log(`[notify] sent ${stats.sent}, retry ${stats.retried} of ${rows.length}`);
  return stats;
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
 * `NOTIFY_CRON` = off | false | 0 | no disables the dispatcher in this process (default on). Exactly one API
 * instance may run it: two would send the same rows twice.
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
