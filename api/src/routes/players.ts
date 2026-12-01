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
    where: { date: { gte: startOfMonthUTC() }, online: false },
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
      streams: true,
      _count: { select: { subscriptions: true } },
    },
  });
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  // only posts where the player is the main person; a mere mention does not put a post on their page
  const postWhere = { published: true, playerId: player.id };
  const [posts, postsCount] = await Promise.all([
    prisma.post.findMany({
      where: postWhere,
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, slug: true, category: true, title: true, titleEn: true, text: true, textEn: true, mediaUrls: true, createdAt: true, _count: { select: { likes: true } } },
    }),
    prisma.post.count({ where: postWhere }),
  ]);
  const { _count, ...rest } = player;
  res.json({
    ...rest,
    followersCount: _count.subscriptions,
    postsCount,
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

export default router;
