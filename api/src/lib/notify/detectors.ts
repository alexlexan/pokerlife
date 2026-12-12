// api/src/lib/notify/detectors.ts — what to notify about: a followed channel went live (called by jobs/streams-cron.ts),
// new posts and big results (scanners over rows with notifiedAt = null, run by jobs/notify-cron.ts — every write path is covered).
import { prisma } from "../prisma";
import { notifyConfigured } from "./config";
import { enqueue, followers } from "./enqueue";
import { bigResultText, newPostText, streamLiveText, type Locale } from "./texts";

const MIN = 60_000;
/** A channel seen live this recently before going live again is the same session (flapping): no second notification. */
export const LIVE_FLAP_MS = 30 * MIN;
/** Posts inserted longer ago are marked notified without sending. */
export const NEW_POST_MAX_AGE_MS = 6 * 60 * MIN;
/** Results added longer ago are marked without sending. */
export const RESULT_MAX_AGE_MS = 24 * 60 * MIN;
/** A result whose event date is older is history, not news. */
export const RESULT_EVENT_MAX_AGE_MS = 14 * 24 * 60 * MIN;
export const BIG_PRIZE_USD = 100_000;
const SCAN_BATCH = 200;

const nameOf = (p: { nameEn: string; nameRu: string | null }, l: Locale) => (l === "ru" ? p.nameRu || p.nameEn : p.nameEn);

/** Streams the checker saw go offline → live; `prevLastLiveAt` = lastLiveAt before this check. */
export type WentLive = { id: string; prevLastLiveAt: Date | null };

export async function notifyStreamsLive(events: WentLive[]): Promise<void> {
  const now = new Date();
  const fresh = events.filter((e) => !e.prevLastLiveAt || now.getTime() - e.prevLastLiveAt.getTime() > LIVE_FLAP_MS);
  if (!fresh.length || !notifyConfigured()) return;
  const streams = await prisma.stream.findMany({
    where: { id: { in: fresh.map((e) => e.id) } },
    select: { id: true, slug: true, channelName: true, title: true, startedAt: true, playerId: true, player: { select: { nameEn: true, nameRu: true } } },
  });
  for (const s of streams) {
    const userIds = await followers({ notify: true, OR: [{ streamId: s.id }, ...(s.playerId ? [{ playerId: s.playerId }] : [])] });
    const session = s.startedAt?.toISOString() ?? now.toISOString().slice(0, 10);
    await enqueue({
      kind: "STREAM_LIVE", dedupeKey: `live:${s.id}:${session}`, userIds, topic: "streams", now,
      build: (l) => ({ ...streamLiveText(l, { name: s.player ? nameOf(s.player, l) : s.channelName, title: s.title }), path: `/streams/${s.slug}` }),
    });
  }
}

/** New published posts → followers of any of their players or of their media source (bell on, «Новости» on). */
export async function scanPosts(): Promise<void> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - NEW_POST_MAX_AGE_MS);
  await prisma.post.updateMany({ where: { published: true, notifiedAt: null, insertedAt: { lt: cutoff } }, data: { notifiedAt: now } });
  // insertedAt: createdAt may be the source/TG date (a post imported late would look old)
  const where = { published: true, notifiedAt: null, insertedAt: { gte: cutoff } };
  if (!notifyConfigured()) {
    const rows = await prisma.post.findMany({ where, select: { id: true }, take: SCAN_BATCH });
    if (rows.length) await prisma.post.updateMany({ where: { id: { in: rows.map((r) => r.id) }, notifiedAt: null }, data: { notifiedAt: now } });
    return;
  }
  const posts = await prisma.post.findMany({
    where,
    orderBy: { insertedAt: "asc" },
    take: SCAN_BATCH,
    select: {
      id: true, slug: true, title: true, titleEn: true, text: true, textEn: true, playerId: true, mediaSourceId: true,
      player: { select: { nameEn: true, nameRu: true } }, mediaSource: { select: { name: true } },
      players: { select: { playerId: true } },
    },
  });
  for (const p of posts) {
    try {
      const playerIds = [...new Set([...(p.playerId ? [p.playerId] : []), ...p.players.map((x) => x.playerId)])];
      const or = [...(playerIds.length ? [{ playerId: { in: playerIds } }] : []), ...(p.mediaSourceId ? [{ mediaSourceId: p.mediaSourceId }] : [])];
      if (or.length) {
        const userIds = await followers({ notify: true, OR: or });
        await enqueue({
          kind: "NEW_POST", dedupeKey: `post:${p.id}`, userIds, topic: "news", now,
          build: (l) => ({
            ...newPostText(l, { ...p, author: p.player ? nameOf(p.player, l) : p.mediaSource?.name ?? null }),
            path: `/posts/${p.slug}`,
          }),
        });
      }
      await prisma.post.updateMany({ where: { id: p.id, notifiedAt: null }, data: { notifiedAt: now } });
    } catch (e) {
      console.error(`[notify] post ${p.id}:`, e);
    }
  }
}

/** Top-3 or a $100 000+ cash of a followed player, event within 14 days → followers with «Крупные результаты» on (bell ignored). */
export const isBigResult = (r: { position: number | null; prizeUsd: number | null; date: Date | null }, now: Date): boolean =>
  !!r.date && now.getTime() - r.date.getTime() <= RESULT_EVENT_MAX_AGE_MS &&
  ((r.position != null && r.position >= 1 && r.position <= 3) || (r.prizeUsd ?? 0) >= BIG_PRIZE_USD);

export async function scanResults(): Promise<void> {
  const now = new Date();
  const cutoff = new Date(now.getTime() - RESULT_MAX_AGE_MS);
  await prisma.playerResult.updateMany({ where: { notifiedAt: null, createdAt: { lt: cutoff } }, data: { notifiedAt: now } });
  const rows = await prisma.playerResult.findMany({
    where: { notifiedAt: null, createdAt: { gte: cutoff } },
    orderBy: { createdAt: "asc" },
    take: SCAN_BATCH,
    select: {
      id: true, playerId: true, position: true, prizeUsd: true, date: true, tournamentName: true, seriesName: true,
      event: { select: { nameEn: true, nameRu: true } }, player: { select: { slug: true, nameEn: true, nameRu: true } },
    },
  });
  if (!rows.length) return;
  const failed = new Set<string>();
  if (notifyConfigured()) {
    for (const r of rows.filter((x) => isBigResult(x, now))) {
      try {
        const userIds = await followers({ playerId: r.playerId });
        await enqueue({
          kind: "BIG_RESULT", dedupeKey: `result:${r.id}`, userIds, topic: "bigResults", now,
          build: (l) => ({
            ...bigResultText(l, {
              player: nameOf(r.player, l), place: r.position, prizeUsd: r.prizeUsd,
              event: (r.event && nameOf(r.event, l)) || r.tournamentName || r.seriesName,
            }),
            path: `/players/${r.player.slug}`,
          }),
        });
      } catch (e) {
        console.error(`[notify] result ${r.id}:`, e);
        failed.add(r.id); // unmarked: retried next tick
      }
    }
  }
  const done = rows.filter((r) => !failed.has(r.id)).map((r) => r.id);
  if (done.length) await prisma.playerResult.updateMany({ where: { id: { in: done }, notifiedAt: null }, data: { notifiedAt: now } });
}
