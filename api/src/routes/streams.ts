// api/src/routes/streams.ts — public: tracked channels and who is live now
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { postSummarySelect, toPostSummary } from "../lib/postDto";
import { alsoLive, compareStreams, parseLiveFilter, publicStreamSelect, relatedTarget, toPublicStream } from "../lib/streams";
import { SITEMAP_CACHE_CONTROL, SITEMAP_SLUGS_MAX } from "../lib/sitemap";
import { sendError } from "../lib/httpError";
import { phase } from "../lib/phase";

const router = Router();

const CACHE = "public, s-maxage=30, stale-while-revalidate=60";
const RELATED_PLAYERS = 6;
const RELATED_POSTS = 3;

/**
 * Active streams in list order (a few hundred rows at most: sorted here, the enum order is not the display order).
 * A live flag the checker has not confirmed for 10 min reads as offline, so `live` is filtered after that.
 */
async function activeStreams(live?: boolean, now = new Date()) {
  const rows = await prisma.stream.findMany({ where: { active: true }, select: publicStreamSelect });
  return rows
    .map((r) => toPublicStream(r, now))
    .filter((r) => live === undefined || r.isLive === live)
    .sort(compareStreams);
}

// GET /streams?live=true|false — active streams: live first, then tournament > player > streamer, then viewers
router.get("/", asyncHandler(async (req, res) => {
  const streams = await activeStreams(parseLiveFilter(req.query.live));
  res.setHeader("Cache-Control", CACHE);
  res.json(streams);
}));

// GET /streams/sitemap — stream pages worth indexing: series broadcasts linked to a series, players' channels
// (slugs only; registered before /:slug)
router.get("/sitemap", asyncHandler(async (_req, res) => {
  const rows = await prisma.stream.findMany({
    where: { active: true, OR: [{ kind: "TOURNAMENT", festivalId: { not: null } }, { kind: "PLAYER" }] },
    orderBy: { slug: "asc" },
    take: SITEMAP_SLUGS_MAX,
    select: { slug: true },
  });
  res.setHeader("Cache-Control", SITEMAP_CACHE_CONTROL);
  res.json(rows);
}));

// GET /streams/:slug — one stream + its series/player, latest posts and other live streams
router.get("/:slug", asyncHandler(async (req, res) => {
  const slug = req.params.slug as string;
  const stream = await prisma.stream.findUnique({
    where: { slug },
    select: { ...publicStreamSelect, id: true, active: true, playerId: true, festivalId: true },
  });
  if (!stream || !stream.active) {
    sendError(res, 404, "not_found", "Stream not found");
    return;
  }
  const { active: _active, playerId: _playerId, festivalId: _festivalId, ...row } = stream;
  const now = new Date();
  const dto = toPublicStream(row, now);
  const target = relatedTarget(stream);

  const [live, related, posts] = await Promise.all([
    activeStreams(true, now),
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
  totalLive: true, totalEarnings: true, bestCash: true, titles: true,
} as const;

async function relatedBlock(target: ReturnType<typeof relatedTarget>) {
  if (!target) return null;
  if ("festivalId" in target) {
    const [festival, players] = await Promise.all([
      prisma.festival.findUnique({
        where: { id: target.festivalId },
        select: {
          slug: true, nameEn: true, nameRu: true, startDate: true, endDate: true, location: true, country: true,
          status: true, timezone: true, coverUrl: true, _count: { select: { events: true } },
        },
      }),
      // our players with results in this series, biggest total earnings first
      prisma.player.findMany({
        where: { results: { some: { event: { festivalId: target.festivalId } } } },
        orderBy: [{ totalEarnings: { sort: "desc", nulls: "last" } }, { id: "asc" }],
        take: RELATED_PLAYERS,
        select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true, totalLive: true, totalEarnings: true },
      }),
    ]);
    if (!festival) return null;
    const { _count, timezone, ...f } = festival;
    return { festival: { ...f, status: phase(f, timezone, new Date()), eventsCount: _count.events }, players };
  }
  const player = await prisma.player.findUnique({ where: { id: target.playerId }, select: playerCardSelect });
  if (!player) return null;
  const above = player.totalEarnings != null ? await prisma.player.count({ where: { totalEarnings: { gt: player.totalEarnings } } }) : null;
  return { player: { ...player, rank: above == null ? null : above + 1 } };
}

export default router;
