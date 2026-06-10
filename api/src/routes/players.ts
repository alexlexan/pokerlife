import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  if (req.headers["x-sync-secret"] !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// GET /players
router.get("/", async (req, res) => {
  try {
    const players = await prisma.player.findMany({
      orderBy: { totalLive: "desc" },
      select: {
        id: true,
        slug: true,
        nameEn: true,
        nameRu: true,
        country: true,
        flagEmoji: true,
        photoUrl: true,
        totalLive: true,
        totalOnline: true,
        hendonmobId: true,
        tgChannel: true,
        twitchChannel: true,
        youtubeChannel: true,
      },
    });
    res.json(players);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /players/:slug
router.get("/:slug", async (req, res) => {
  try {
    const player = await prisma.player.findUnique({
      where: { slug: req.params.slug as string },
      include: {
        results: { orderBy: { date: "desc" }, take: 50 },
        posts: {
          where: { published: true },
          orderBy: { createdAt: "desc" },
          take: 10,
          select: {
            id: true, slug: true, category: true,
            titleRu: true, titleEn: true,
            bodyRu: true, bodyEn: true,
            mediaUrls: true, createdAt: true,
            reactions: { select: { emoji: true, userId: true } },
          },
        },
        streams: true,
      },
    });
    if (!player) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    res.json(player);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /players/scrape — upsert player from HendonMob scraper
router.post("/scrape", requireSyncSecret, async (req: Request, res: Response) => {
  const { hendonmobId, hendonmobUrl, nameEn, country, flagEmoji, photoUrl, totalLive } =
    req.body as {
      hendonmobId: string;
      hendonmobUrl: string;
      nameEn: string;
      country: string | null;
      flagEmoji: string | null;
      photoUrl: string | null;
      totalLive: number | null;
    };

  if (!hendonmobId || !nameEn) {
    res.status(400).json({ error: "hendonmobId and nameEn required" });
    return;
  }

  try {
    const slug = nameEn
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

    const player = await prisma.player.upsert({
      where: { hendonmobId },
      create: {
        slug,
        hendonmobId,
        hendonmobUrl,
        nameEn,
        country,
        flagEmoji,
        photoUrl,
        totalLive,
      },
      update: {
        hendonmobUrl,
        nameEn,
        country,
        flagEmoji,
        photoUrl,
        totalLive,
      },
    });

    res.json({ ok: true, playerId: player.id });
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /players/scrape/results — bulk upsert tournament results
router.post("/scrape/results", requireSyncSecret, async (req: Request, res: Response) => {
  const { hendonmobId, results } = req.body as {
    hendonmobId: string;
    results: Array<{
      position: number | null;
      prize: number | null;
      currency: string;
      date: string | null;
      tournamentName: string;
      seriesName: string | null;
    }>;
  };

  if (!hendonmobId || !Array.isArray(results)) {
    res.status(400).json({ error: "hendonmobId and results[] required" });
    return;
  }

  try {
    const player = await prisma.player.findUnique({ where: { hendonmobId } });
    if (!player) {
      res.status(404).json({ error: "Player not found" });
      return;
    }

    // Bulk insert — skip duplicates by using createMany with skipDuplicates
    // We treat (playerId + tournamentName + date) as a soft unique key
    const data = results.map((r) => ({
      playerId: player.id,
      position: r.position,
      prize: r.prize,
      currency: r.currency,
      date: r.date ? new Date(r.date) : null,
      tournamentName: r.tournamentName,
      seriesName: r.seriesName,
    }));

    // Delete old results and re-insert fresh data
    await prisma.playerResult.deleteMany({ where: { playerId: player.id } });
    await prisma.playerResult.createMany({ data });

    res.json({ ok: true, count: data.length });
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
