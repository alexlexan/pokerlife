// api/src/jobs/streams-cron.ts — who is live now: Twitch Helix + YouTube (RSS + videos.list), every 3 min
import cron from "node-cron";
import { prisma } from "../lib/prisma";
import { checkTwitchLive, twitchConfigured, twitchUsers } from "../lib/twitch";
import { channelsById, latestVideoIds, liveStatus, resolveHandles, youtubeConfigured, type YoutubeVideoStatus } from "../lib/youtube";

type Platform = "TWITCH" | "YOUTUBE";

export interface LiveInfo {
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  videoId: string | null;
  startedAt: Date | null;
}

/** Row update for one stream: live → all live fields; offline → clear videoId/viewers/startedAt (title/thumbnail stay as last seen). */
export function liveData(live: LiveInfo | null, now: Date) {
  if (!live) return { isLive: false, videoId: null, viewerCount: null, startedAt: null, lastChecked: now };
  return { isLive: true, ...live, lastChecked: now };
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

type Row = { id: string; channelId: string; handle: string | null; channelName: string; avatarUrl: string | null };

async function checkTwitch(rows: Row[]) {
  const now = new Date();
  const statuses = await checkTwitchLive(rows.map((r) => r.channelId));
  const byLogin = new Map(statuses.map((s) => [s.channelId, s]));
  for (const r of rows) {
    const s = byLogin.get(r.channelId);
    const live = s?.isLive ? { title: s.title, viewerCount: s.viewerCount, thumbnailUrl: s.thumbnailUrl, videoId: null, startedAt: s.startedAt } : null;
    await prisma.stream.updateMany({ where: { id: r.id }, data: liveData(live, now) });
  }
  // avatar (and display name, when the name is still the bare login) once per channel
  const missing = rows.filter((r) => !r.avatarUrl);
  if (missing.length) {
    const users = await twitchUsers(missing.map((r) => r.channelId));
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

async function checkYoutube(rows: Row[]) {
  const now = new Date();
  let units = 0;

  // 1) @handle → UC… id (1 unit each, once per channel)
  const pending = rows.filter((r) => r.channelId.startsWith("handle:") && r.handle);
  if (pending.length) {
    const resolved = await resolveHandles(pending.map((r) => r.handle!));
    units += pending.length;
    for (const r of pending) {
      const c = resolved[r.handle!];
      if (!c) {
        console.warn(`[streams] youtube: handle @${r.handle} not found`);
        continue;
      }
      const dup = await prisma.stream.findUnique({ where: { channelId_platform: { channelId: c.channelId, platform: "YOUTUBE" } }, select: { id: true } });
      if (dup) {
        // the same channel is already tracked by its UC… id: keep that row, retire this one
        await prisma.stream.update({ where: { id: dup.id }, data: { handle: r.handle } });
        await prisma.stream.update({ where: { id: r.id }, data: { active: false } });
        console.warn(`[streams] youtube: @${r.handle} is already tracked as ${c.channelId}; the handle row was deactivated`);
        continue;
      }
      await prisma.stream.update({
        where: { id: r.id },
        data: {
          channelId: c.channelId,
          avatarUrl: r.avatarUrl ?? c.avatarUrl,
          ...(r.channelName === r.handle && { channelName: c.title }),
        },
      });
      r.channelId = c.channelId;
      r.avatarUrl = r.avatarUrl ?? c.avatarUrl;
    }
  }
  const ready = rows.filter((r) => !r.channelId.startsWith("handle:"));

  // 2) avatars of channels added by UC… id (50 per unit)
  const noAvatar = ready.filter((r) => !r.avatarUrl);
  if (noAvatar.length) {
    const { channels, units: u } = await channelsById(noAvatar.map((r) => r.channelId));
    units += u;
    for (const r of noAvatar) {
      const c = channels.get(r.channelId);
      if (c?.avatarUrl) await prisma.stream.update({ where: { id: r.id }, data: { avatarUrl: c.avatarUrl } });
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
  }
  console.log(`[streams] youtube: ${live.size} live of ${ready.length}; ${ids.length} videos checked; quota units used: ${units}`);
}

export async function checkStreams() {
  const streams = await prisma.stream.findMany({
    where: { active: true },
    select: { id: true, platform: true, channelId: true, handle: true, channelName: true, avatarUrl: true },
  });
  const of = (p: Platform) => streams.filter((s) => s.platform === p);
  // one failing platform never stops the other
  if (of("TWITCH").length && platformReady("TWITCH")) {
    await checkTwitch(of("TWITCH")).catch((e) => console.error("[streams] twitch check failed:", e));
  }
  if (of("YOUTUBE").length && platformReady("YOUTUBE")) {
    await checkYoutube(of("YOUTUBE")).catch((e) => console.error("[streams] youtube check failed:", e));
  }
}

let running = false;
async function tick() {
  if (running) return; // a slow run must not overlap the next one
  running = true;
  try {
    await checkStreams();
  } catch (e) {
    console.error("[streams] check failed:", e);
  } finally {
    running = false;
  }
}

export function startStreamsCron() {
  void tick();
  cron.schedule("*/3 * * * *", () => void tick());
  console.log("[streams] Cron started (every 3 min)");
}
