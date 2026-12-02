// api/src/routes/stats.ts — public site numbers for the /partners page.
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";

const router = Router();

const TTL_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

export interface SiteStats {
  /** Players in the base. */
  players: number;
  /** Posts published in the last 30 days. */
  postsLast30Days: number;
  /** Series (festivals) in the calendar. */
  festivals: number;
  /** Telegram channels in the feed: players with a channel + active media sources with one. */
  tgChannels: number;
}

let cached: { at: number; value: SiteStats } | null = null;

/** Test hook. */
export function resetSiteStatsCache() {
  cached = null;
}

async function loadSiteStats(now: number): Promise<SiteStats> {
  const [players, postsLast30Days, festivals, playerChannels, mediaChannels] = await Promise.all([
    prisma.player.count(),
    prisma.post.count({ where: { published: true, createdAt: { gte: new Date(now - 30 * DAY_MS) } } }),
    prisma.festival.count(),
    prisma.player.count({ where: { tgChannel: { not: null } } }),
    prisma.mediaSource.count({ where: { active: true, tgChannel: { not: null } } }),
  ]);
  return { players, postsLast30Days, festivals, tgChannels: playerChannels + mediaChannels };
}

// GET /stats/site — cached in memory for 10 minutes (and by any HTTP cache in front for as long).
router.get("/site", asyncHandler(async (_req, res) => {
  const now = Date.now();
  if (!cached || now - cached.at > TTL_MS) cached = { at: now, value: await loadSiteStats(now) };
  res.setHeader("Cache-Control", "public, max-age=600");
  res.json(cached.value);
}));

export default router;
