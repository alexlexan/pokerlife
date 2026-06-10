import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-sync-secret"];
  if (!secret || secret !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// POST /stories/sync — called by parser
router.post("/sync", requireSyncSecret, async (req: Request, res: Response) => {
  const { tgMessageId, tgChannelUsername, s3Url, duration, date } = req.body as {
    tgMessageId: string;
    tgChannelUsername: string;
    s3Url: string;
    duration: number | null;
    date: string;
  };

  if (!tgMessageId || !tgChannelUsername || !s3Url || !date) {
    res.status(400).json({ error: "tgMessageId, tgChannelUsername, s3Url, date required" });
    return;
  }

  const player = await prisma.player.findFirst({
    where: { tgChannel: tgChannelUsername },
  });

  try {
    const story = await prisma.story.upsert({
      where: {
        tgChannelUsername_tgMessageId: { tgChannelUsername, tgMessageId },
      },
      create: {
        tgMessageId,
        tgChannelUsername,
        playerId: player?.id ?? null,
        s3Url,
        duration: duration ?? null,
        date: new Date(date),
      },
      update: { s3Url },
    });

    res.json({ ok: true, id: story.id });
  } catch (err) {
    console.error("[stories] Error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /stories?limit=30&cursor=
router.get("/", async (req: Request, res: Response) => {
  try {
    const { limit = "30", cursor } = req.query;

    const stories = await prisma.story.findMany({
      orderBy: { date: "desc" },
      take: Math.min(Number(limit), 100),
      ...(cursor ? { skip: 1, cursor: { id: cursor as string } } : {}),
      include: {
        player: {
          select: { slug: true, nameEn: true, nameRu: true, photoUrl: true },
        },
      },
    });

    res.json(stories);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
