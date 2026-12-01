// api/src/routes/streams.ts — public: tracked channels and who is live now
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { postSummarySelect, toPostSummary } from "../lib/postDto";
import { alsoLive, compareStreams, parseLiveFilter, publicStreamSelect, relatedTarget } from "../lib/streams";

const router = Router();

const CACHE = "public, s-maxage=30, stale-while-revalidate=60";
const RELATED_PLAYERS = 6;
const RELATED_POSTS = 3;

/** Active streams in list order (a few hundred rows at most: sorted here, the enum order is not the display order). */
async function activeStreams(live?: boolean) {
  const rows = await prisma.stream.findMany({
    where: { active: true, ...(live !== undefined && { isLive: live }) },
    select: publicStreamSelect,
  });
  return rows.sort(compareStreams);
}

// GET /streams?live=true|false — active streams: live first, then tournament > player > streamer, then viewers
router.get("/", asyncHandler(async (req, res) => {
  const streams = await activeStreams(parseLiveFilter(req.query.live));
  res.setHeader("Cache-Control", CACHE);
  res.json(streams);
}));

// GET /streams/:slug — one stream + its series/player, latest posts and other live streams
router.get("/:slug", asyncHandler(async (req, res) => {
  const slug = req.params.slug as string;
  const stream = await prisma.stream.findUnique({
    where: { slug },
    select: { ...publicStreamSelect, active: true, playerId: true, festivalId: true },
  });
  if (!stream || !stream.active) {
    res.status(404).json({ error: "Stream not found" });
    return;
  }
  const { active: _active, playerId: _playerId, festivalId: _festivalId, ...dto } = stream;
  const target = relatedTarget(stream);

  const [live, related, posts] = await Promise.all([
    activeStreams(true),
    relatedBlock(target),
    target
      ? prisma.post.findMany({
          where: { published: true, ...target },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: RELATED_POSTS,
          select: postSummarySelect,
        })
      : Promise.resolve([]),
  ]);

  res.setHeader("Cache-Control", CACHE);
  res.json({
    ...dto,
    related,
    posts: posts.map((p) => toPostSummary(p)),
    alsoLive: alsoLive(live, slug),
  });
}));

const playerCardSelect = {
  id: true, slug: true, nameEn: true, nameRu: true, country: true, flagEmoji: true, photoUrl: true,
  totalLive: true, bestCash: true, titles: true,
} as const;

async function relatedBlock(target: ReturnType<typeof relatedTarget>) {
  if (!target) return null;
  if ("festivalId" in target) {
    const [festival, players] = await Promise.all([
      prisma.festival.findUnique({
        where: { id: target.festivalId },
        select: {
          slug: true, nameEn: true, nameRu: true, startDate: true, endDate: true, location: true, country: true,
          status: true, coverUrl: true, _count: { select: { events: true } },
        },
      }),
      // our players with results in this series, biggest live earnings first
      prisma.player.findMany({
        where: { results: { some: { event: { festivalId: target.festivalId } } } },
        orderBy: [{ totalLive: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: RELATED_PLAYERS,
        select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true, totalLive: true },
      }),
    ]);
    if (!festival) return null;
    const { _count, ...f } = festival;
    return { festival: { ...f, eventsCount: _count.events }, players };
  }
  const player = await prisma.player.findUnique({ where: { id: target.playerId }, select: playerCardSelect });
  if (!player) return null;
  const above = player.totalLive != null ? await prisma.player.count({ where: { totalLive: { gt: player.totalLive } } }) : null;
  return { player: { ...player, rank: above == null ? null : above + 1 } };
}

export default router;
