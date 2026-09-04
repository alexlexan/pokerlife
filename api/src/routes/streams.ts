import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { Platform } from "../generated/prisma/client";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  if (req.headers["x-sync-secret"] !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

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

  let upserted = 0;
  for (const s of streams) {
    if (!s.channelId || !s.channelName || !s.platform) continue;

    let playerId: string | undefined;
    if (s.playerSlug) {
      const player = await prisma.player.findUnique({ where: { slug: s.playerSlug }, select: { id: true } });
      playerId = player?.id;
    }

    await prisma.stream.upsert({
      where: { channelId_platform: { channelId: s.channelId, platform: s.platform } },
      update: {
        channelName: s.channelName,
        ...(playerId !== undefined && { playerId }),
      },
      create: {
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
