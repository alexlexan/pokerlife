import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { pickFields, startOfMonthUTC, sumPrizesByPlayer } from "../lib/aggregates";

const router = Router();

// GET /players
router.get("/", asyncHandler(async (_req, res) => {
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
      bestCash: true,
      hendonmobId: true,
      tgChannel: true,
      twitchChannel: true,
      youtubeChannel: true,
      city: true,
      titles: true,
    },
  });
  // «Игрок месяца» on the home page: prize sum of results dated this calendar month (UTC)
  const monthly = await prisma.playerResult.findMany({
    where: { date: { gte: startOfMonthUTC() } },
    select: { playerId: true, prize: true },
  });
  const monthTotals = sumPrizesByPlayer(monthly);
  res.json(players.map((p) => ({ ...p, monthEarnings: monthTotals.get(p.id) ?? null })));
}));

// GET /players/tg-channels — list players with a TG channel (internal)
router.get("/tg-channels", requireSyncSecret, asyncHandler(async (_req, res) => {
  const players = await prisma.player.findMany({
    where: { tgChannel: { not: null } },
    select: { tgChannel: true, slug: true },
  });
  res.json(players.map((p) => ({ username: p.tgChannel!, playerSlug: p.slug })));
}));

// GET /players/media-channels — list active media sources with a TG channel (internal)
router.get("/media-channels", requireSyncSecret, asyncHandler(async (_req, res) => {
  const sources = await prisma.mediaSource.findMany({
    where: { tgChannel: { not: null }, active: true },
    select: { tgChannel: true, slug: true },
  });
  res.json(sources.map((s) => ({ username: s.tgChannel!, mediaSourceSlug: s.slug })));
}));

// GET /players/:slug
router.get("/:slug", asyncHandler(async (req, res) => {
  const player = await prisma.player.findUnique({
    where: { slug: req.params.slug as string },
    include: {
      results: { orderBy: { date: "desc" } },
      posts: {
        where: { published: true },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true, slug: true, category: true,
          text: true,
          mediaUrls: true, createdAt: true,
          _count: { select: { likes: true } },
        },
      },
      streams: true,
      _count: { select: { subscriptions: true, posts: { where: { published: true } } } },
    },
  });
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  const { _count, posts, ...rest } = player;
  res.json({
    ...rest,
    followersCount: _count.subscriptions,
    postsCount: _count.posts,
    posts: posts.map(({ _count: c, ...post }) => ({ ...post, likeCount: c.likes })),
  });
}));

// PATCH /players/:slug — manual fields not covered by the HendonMob scraper (internal)
const PLAYER_MANUAL_FIELDS = {
  city: "string",
  titles: "int",
  bio: "string",
  bioRu: "string",
  tgChannel: "string",
  twitchChannel: "string",
  youtubeChannel: "string",
} as const;

router.patch("/:slug", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const picked = pickFields(req.body ?? {}, PLAYER_MANUAL_FIELDS);
  if ("error" in picked) {
    res.status(400).json({ error: picked.error });
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.player.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  const player = await prisma.player.update({ where: { slug }, data: picked.data });
  res.json(player);
}));

// POST /players/scrape — upsert player from HendonMob scraper
router.post("/scrape", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const { hendonmobId, hendonmobUrl, nameEn, nameRu, country, flagEmoji, photoUrl, totalLive, city } =
    req.body as {
      hendonmobId: string;
      hendonmobUrl?: string;
      nameEn?: string;
      nameRu?: string | null;
      country: string | null;
      flagEmoji: string | null;
      photoUrl: string | null;
      totalLive: number | null;
      city?: string | null;
    };

  if (!hendonmobId) {
    res.status(400).json({ error: "hendonmobId required" });
    return;
  }

  // nameRu-only update (no nameEn means we're just patching the Russian name)
  if (!nameEn) {
    const updated = await prisma.player.update({
      where: { hendonmobId },
      data: { ...(nameRu !== undefined && { nameRu }) },
    });
    res.json({ ok: true, playerId: updated.id });
    return;
  }

  let slug = nameEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  // Avoid slug collision: if another player already uses this slug, append hendonmobId
  const existing = await prisma.player.findUnique({ where: { slug }, select: { hendonmobId: true } });
  if (existing && existing.hendonmobId !== hendonmobId) {
    slug = `${slug}-${hendonmobId}`;
  }

  const player = await prisma.player.upsert({
    where: { hendonmobId },
    create: {
      slug,
      hendonmobId,
      hendonmobUrl: hendonmobUrl!,
      nameEn,
      nameRu: nameRu ?? null,
      country,
      flagEmoji,
      photoUrl,
      totalLive,
      city: city ?? null,
    },
    update: {
      slug,
      hendonmobUrl,
      nameEn,
      ...(nameRu !== undefined && { nameRu }),
      country,
      flagEmoji,
      photoUrl,
      totalLive,
      ...(city !== undefined && { city }),
    },
  });

  res.json({ ok: true, playerId: player.id });
}));

// POST /players/scrape/results — bulk upsert tournament results
router.post("/scrape/results", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const { hendonmobId, results } = req.body as {
    hendonmobId: string;
    results: Array<{
      position: number | null;
      prize: number | null;
      currency: string;
      date: string | null;
      country: string | null;
      tournamentName: string;
      seriesName: string | null;
    }>;
  };

  if (!hendonmobId || !Array.isArray(results)) {
    res.status(400).json({ error: "hendonmobId and results[] required" });
    return;
  }

  const player = await prisma.player.findUnique({ where: { hendonmobId } });
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  const data = results.map((r) => ({
    playerId: player.id,
    position: r.position,
    prize: r.prize,
    currency: r.currency,
    date: r.date ? new Date(r.date) : null,
    country: r.country ?? null,
    tournamentName: r.tournamentName,
    seriesName: r.seriesName,
  }));

  await prisma.$transaction([
    prisma.playerResult.deleteMany({ where: { playerId: player.id } }),
    prisma.playerResult.createMany({ data }),
  ]);

  res.json({ ok: true, count: data.length });
}));

export default router;
