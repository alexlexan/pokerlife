// api/src/jobs/streams-cron.ts — who is live now: Twitch Helix + YouTube (RSS + videos.list), every 3 min
import cron from "node-cron";
import { prisma } from "../lib/prisma";
import { checkTwitchLive, twitchConfigured, twitchUsers } from "../lib/twitch";
import { channelsById, latestVideoIds, liveStatus, resolveHandles, youtubeConfigured, type YoutubeVideoStatus } from "../lib/youtube";
import { STALE_LIVE_MS, absorbHandleRow, handleDue } from "../lib/streams";
import { notifyStreamsLive, type WentLive } from "../lib/notify/detectors";

type Platform = "TWITCH" | "YOUTUBE";

export interface LiveInfo {
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  videoId: string | null;
  startedAt: Date | null;
}

/**
 * Row update for one stream: live → all live fields + lastLiveAt; offline → clear videoId/viewers/startedAt
 * (title/thumbnail and lastLiveAt stay as last seen: «Был в эфире 3 дня назад» on the «Подписки» tab).
 */
export function liveData(live: LiveInfo | null, now: Date) {
  if (!live) return { isLive: false, videoId: null, viewerCount: null, startedAt: null, lastChecked: now };
  return { isLive: true, ...live, lastChecked: now, lastLiveAt: now };
}

/** Per channel, the live video with most viewers among its latest feed videos. */
export function pickYoutubeLive(feeds: Map<string, string[]>, videos: Map<string, YoutubeVideoStatus>): Map<string, YoutubeVideoStatus> {
  const out = new Map<string, YoutubeVideoStatus>();
  for (const [channelId, ids] of feeds) {
    for (const id of ids) {
      const v = videos.get(id);
      if (!v || v.status !== "live" || v.channelId !== channelId) continue;
      const cur = out.get(channelId);
      if (!cur || (v.viewerCount ?? 0) > (cur.viewerCount ?? 0)) out.set(channelId, v);
    }
  }
  return out;
}

const warned = new Set<Platform>();
/** false (with one warning per process) when the platform's keys are missing. */
export function platformReady(platform: Platform, warn: (msg: string) => void = console.warn): boolean {
  const ok = platform === "TWITCH" ? twitchConfigured() : youtubeConfigured();
  if (!ok && !warned.has(platform)) {
    warned.add(platform);
    warn(platform === "TWITCH"
      ? "[streams] TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET not set — Twitch channels are not checked"
      : "[streams] YOUTUBE_API_KEY not set — YouTube channels are not checked");
  }
  return ok;
}

async function pool<T, R>(items: T[], size: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  }));
  return out;
}

type Row = {
  id: string; channelId: string; handle: string | null; channelName: string; avatarUrl: string | null; lastChecked: Date | null;
  /** Before this check: an offline → live transition notifies followers (lib/notify/detectors.ts). */
  isLive: boolean; lastLiveAt: Date | null;
};

/** Collects the channels that went live in this check. */
const wentLive = (out: WentLive[], r: Row, live: unknown) => {
  if (live && !r.isLive) out.push({ id: r.id, prevLastLiveAt: r.lastLiveAt });
};

async function checkTwitch(rows: Row[], live: WentLive[]) {
  const now = new Date();
  const statuses = await checkTwitchLive(rows.map((r) => r.channelId));
  const byLogin = new Map(statuses.map((s) => [s.channelId, s]));
  for (const r of rows) {
    const s = byLogin.get(r.channelId);
    const info = s?.isLive ? { title: s.title, viewerCount: s.viewerCount, thumbnailUrl: s.thumbnailUrl, videoId: null, startedAt: s.startedAt } : null;
    await prisma.stream.updateMany({ where: { id: r.id }, data: liveData(info, now) });
    wentLive(live, r, info);
  }
  // avatar (and display name, when the name is still the bare login) once per channel
  const missing = rows.filter((r) => !r.avatarUrl);
  if (missing.length) {
    const users = await twitchUsers(missing.map((r) => r.channelId));
    const unknown = missing.filter((r) => !users.has(r.channelId)).map((r) => r.channelId);
    // one line per run: a renamed or banned login, or a typo in the link
    if (unknown.length) console.warn(`[streams] twitch: no such user(s): ${unknown.join(", ")} — check the channel links`);
    for (const r of missing) {
      const u = users.get(r.channelId);
      if (!u) continue;
      await prisma.stream.update({
        where: { id: r.id },
        data: { avatarUrl: u.avatarUrl, ...(r.channelName === r.channelId && { channelName: u.displayName }) },
      });
    }
  }
  console.log(`[streams] twitch: ${statuses.filter((s) => s.isLive).length} live of ${rows.length}`);
}

async function checkYoutube(rows: Row[], went: WentLive[]) {
  const now = new Date();
  let units = 0;

  // 1) @handle → UC… id (1 unit each, once per channel; a miss is retried after 24 h, see handleDue)
  const pending = rows.filter((r) => handleDue(r, now));
  if (pending.length) {
    const resolved = await resolveHandles(pending.map((r) => r.handle!));
    units += pending.length;
    for (const r of pending) {
      const c = resolved[r.handle!];
      if (c === undefined) continue; // the request failed (already logged): retry next run
      if (c === null) {
        // lastChecked on a `handle:` row = the last miss; `streams list` shows it as «handle not found»
        await prisma.stream.update({ where: { id: r.id }, data: { lastChecked: now } });
        console.warn(`[streams] youtube: handle @${r.handle} not found (next try in 24 h)`);
        continue;
      }
      const dup = await prisma.stream.findUnique({ where: { channelId_platform: { channelId: c.channelId, platform: "YOUTUBE" } }, select: { id: true } });
      if (dup) {
        // the same channel is already tracked by its UC… id: fold this row's links into that one and delete it
        await prisma.$transaction((tx) => absorbHandleRow(tx, r.id, dup.id, r.handle!));
        console.warn(`[streams] youtube: @${r.handle} is already tracked as ${c.channelId}; merged the handle row into it`);
        continue;
      }
      await prisma.stream.update({
        where: { id: r.id },
        data: {
          channelId: c.channelId,
          avatarUrl: r.avatarUrl ?? c.avatarUrl,
          lastChecked: null,
          ...(r.channelName === r.handle && { channelName: c.title }),
        },
      });
      r.channelId = c.channelId;
      r.avatarUrl = r.avatarUrl ?? c.avatarUrl;
    }
  }
  const ready = rows.filter((r) => !r.channelId.startsWith("handle:"));

  // 2) avatar and handle (snippet.customUrl → the short «youtube.com/@x» label) of channels added by UC… id
  //    (50 per unit; a channel without a custom URL is asked again each run, ≤ 1 unit per 50 such channels)
  const incomplete = ready.filter((r) => !r.avatarUrl || !r.handle);
  if (incomplete.length) {
    const { channels, units: u } = await channelsById(incomplete.map((r) => r.channelId));
    units += u;
    for (const r of incomplete) {
      const c = channels.get(r.channelId);
      if (!c) continue;
      const data = { ...(!r.avatarUrl && c.avatarUrl && { avatarUrl: c.avatarUrl }), ...(!r.handle && c.handle && { handle: c.handle }) };
      if (Object.keys(data).length) await prisma.stream.update({ where: { id: r.id }, data });
    }
  }

  // 3) latest videos from RSS (free) → videos.list (1 unit per 50 videos)
  const feeds = new Map<string, string[]>();
  await pool(ready, 8, async (r) => {
    try {
      feeds.set(r.channelId, await latestVideoIds(r.channelId));
    } catch (e) {
      console.warn(`[streams] youtube RSS ${r.channelId}: ${(e as Error).message}`);
    }
  });
  const ids = [...new Set([...feeds.values()].flat())];
  const { videos, units: u } = await liveStatus(ids);
  units += u;
  const live = pickYoutubeLive(feeds, videos);

  for (const r of ready) {
    if (!feeds.has(r.channelId)) continue; // RSS failed: keep the previous state
    const v = live.get(r.channelId);
    const info = v ? { title: v.title, viewerCount: v.viewerCount, thumbnailUrl: v.thumbnailUrl, videoId: v.videoId, startedAt: v.startedAt } : null;
    await prisma.stream.updateMany({ where: { id: r.id }, data: liveData(info, now) });
    wentLive(went, r, info);
  }
  console.log(`[streams] youtube: ${live.size} live of ${ready.length}; ${ids.length} videos checked; quota units used: ${units}`);
}

/**
 * Where-clause of live rows the checker has not confirmed within STALE_LIVE_MS (their platform failed,
 * its keys were removed, or the channel's RSS keeps failing).
 */
export function staleLiveWhere(now: Date) {
  return { isLive: true, lastChecked: { lt: new Date(now.getTime() - STALE_LIVE_MS) } };
}

/** Switch stale live flags off, so a broken platform never leaves channels «live» forever. */
async function clearStaleLive(now: Date) {
  const { count } = await prisma.stream.updateMany({ where: staleLiveWhere(now), data: liveData(null, now) });
  if (count) console.warn(`[streams] ${count} live flag(s) not confirmed for ${STALE_LIVE_MS / 60_000} min — set offline`);
}

export async function checkStreams() {
  const streams = await prisma.stream.findMany({
    where: { active: true },
    select: {
      id: true, platform: true, channelId: true, handle: true, channelName: true, avatarUrl: true, lastChecked: true,
      isLive: true, lastLiveAt: true,
    },
  });
  const went: WentLive[] = [];
  const of = (p: Platform) => streams.filter((s) => s.platform === p);
  // one failing platform never stops the other
  if (of("TWITCH").length && platformReady("TWITCH")) {
    await checkTwitch(of("TWITCH"), went).catch((e) => console.error("[streams] twitch check failed:", e));
  }
  if (of("YOUTUBE").length && platformReady("YOUTUBE")) {
    await checkYoutube(of("YOUTUBE"), went).catch((e) => console.error("[streams] youtube check failed:", e));
  }
  // after both checks (whether they failed or not): a refreshed row is never stale
  await clearStaleLive(new Date());
  // notifications never break the checker
  if (went.length) await notifyStreamsLive(went).catch((e) => console.error("[streams] notify failed:", e));
}

/** The run in progress (a slow run must not overlap the next one; shutdown waits for it). */
let running: Promise<void> | null = null;
let task: ReturnType<typeof cron.schedule> | null = null;

function tick(): Promise<void> {
  if (running) return running;
  running = checkStreams()
    .catch((e) => console.error("[streams] check failed:", e))
    .finally(() => {
      running = null;
    });
  return running;
}

/**
 * Run the checker in this process? `STREAMS_CRON` = off | false | 0 disables it (default on).
 *
 * Exactly one API instance may run the checker (two would double the YouTube quota and race on the rows).
 * A Postgres advisory lock is not used: session locks (`pg_try_advisory_lock`) are unreliable through PgBouncer
 * in transaction pooling — lock and unlock can land on different server connections — and
 * `pg_try_advisory_xact_lock` only holds while one transaction stays open, i.e. a pooled connection would be
 * pinned for the whole run of slow Twitch/YouTube calls. So: an env switch, set to on for exactly one service.
 */
export function streamsCronEnabled(env: string | undefined = process.env.STREAMS_CRON): boolean {
  return !/^(off|false|0|no)$/i.test((env ?? "").trim());
}

export function startStreamsCron() {
  if (!streamsCronEnabled()) {
    console.log("[streams] Cron disabled (STREAMS_CRON=off): another instance checks live status");
    return;
  }
  void tick();
  task = cron.schedule("*/3 * * * *", () => void tick());
  console.log("[streams] Cron started (every 3 min)");
}

/** Graceful shutdown: no new runs, and the one in progress (if any) finishes before the DB pool is closed. */
export async function stopStreamsCron(): Promise<void> {
  await task?.stop();
  task = null;
  await running;
}
