import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { Platform } from "../generated/prisma/client";
import { streamSlug } from "../lib/streams";

const router = Router();

// GET /streams
router.get("/", asyncHandler(async (_req, res) => {
  const streams = await prisma.stream.findMany({
    orderBy: [{ isLive: "desc" }, { viewerCount: "desc" }],
    include: {
      player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true } },
    },
  });
  res.json(streams);
}));

// POST /streams/sync — upsert streamers
router.post("/sync", requireSyncSecret, asyncHandler(async (req, res) => {
  const { streams } = req.body as {
    streams: Array<{
      channelId: string;
      channelName: string;
      platform: Platform;
      playerSlug?: string;
    }>;
  };

  if (!Array.isArray(streams) || streams.length === 0) {
    res.status(400).json({ error: "streams array required" });
    return;
  }

  // Batch-fetch all players to avoid N+1
  const playerSlugs = streams.map((s) => s.playerSlug).filter((s): s is string => !!s);
  const players = playerSlugs.length > 0
    ? await prisma.player.findMany({ where: { slug: { in: playerSlugs } }, select: { id: true, slug: true } })
    : [];
  const playerMap = new Map(players.map((p) => [p.slug, p.id]));

  let upserted = 0;
  for (const s of streams) {
    if (!s.channelId || !s.channelName || !s.platform) continue;

    const playerId = s.playerSlug ? playerMap.get(s.playerSlug) : undefined;

    await prisma.stream.upsert({
      where: { channelId_platform: { channelId: s.channelId, platform: s.platform } },
      update: {
        channelName: s.channelName,
        ...(playerId !== undefined && { playerId }),
      },
      create: {
        slug: streamSlug(s.platform, s.channelId),
        channelId: s.channelId,
        channelName: s.channelName,
        platform: s.platform,
        ...(playerId !== undefined && { playerId }),
      },
    });
    upserted++;
  }

  res.json({ upserted });
}));


export default router;
