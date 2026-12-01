import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, optionalAuth, AuthRequest } from "../middleware/auth";
import { PostCategory } from "../generated/prisma/client";
import { NEWS_MAX, SITEMAP_CHUNK, chunkIndex, newsSelect, parseLimit, parseSince, sitemapSelect, toSitemapItem } from "../lib/sitemap";

const VALID_CATEGORIES = new Set<string>([
  "EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS",
]);

const router = Router();

/** Author blocks, counters and the viewer's like — shared by the list and the single post. */
export function postInclude(userId?: string) {
  return {
    player: { select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true } },
    mediaSource: { select: { id: true, slug: true, name: true, avatarUrl: true } },
    players: { select: { player: { select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true } } } },
    _count: { select: { likes: true, comments: { where: { status: "VISIBLE" as const } } } },
    ...(userId ? { likes: { where: { userId }, select: { id: true } } } : {}),
  };
}

/** Prisma row → API shape: counters flattened, `likedByMe` instead of the raw likes relation. */
export function toPostDto<T extends { _count: { likes: number; comments: number }; likes?: unknown; players?: { player: unknown }[] }>(p: T) {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { _count, likes, players, notionPageId, tgMessageId, tgChannelId, ...rest } = p as T & { notionPageId?: unknown; tgMessageId?: unknown; tgChannelId?: unknown };
  return {
    ...rest,
    players: (players ?? []).map((x) => x.player),
    likeCount: _count.likes,
    commentsCount: _count.comments,
    likedByMe: Array.isArray(likes) && likes.length > 0,
  };
}

// GET /posts?category=LIFE&limit=20&cursor=...&favorites=true
router.get("/", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  const { category, limit = "20", cursor, favorites } = req.query;
  const rawPlayerId = req.query.playerId;
  const playerId = typeof rawPlayerId === "string" ? rawPlayerId : Array.isArray(rawPlayerId) && typeof rawPlayerId[0] === "string" ? rawPlayerId[0] : undefined;
  const userId = req.userId;

  const take = Math.max(1, Math.min(parseInt(String(limit), 10) || 20, 50));
  const safeCategory = category && VALID_CATEGORIES.has(category as string)
    ? (category as PostCategory)
    : undefined;

  // Build favorites filter — posts from subscribed players/mediaSources
  let favoritesFilter = {};
  if (favorites === "true" && userId) {
    const subs = await prisma.subscription.findMany({
      where: { userId },
      select: { playerId: true, mediaSourceId: true },
    });
    const playerIds = subs.map((s) => s.playerId).filter(Boolean) as string[];
    const mediaSourceIds = subs.map((s) => s.mediaSourceId).filter(Boolean) as string[];
    favoritesFilter = {
      OR: [
        ...(playerIds.length > 0
          ? [{ playerId: { in: playerIds } }]
          : []),
        ...(mediaSourceIds.length > 0 ? [{ mediaSourceId: { in: mediaSourceIds } }] : []),
      ],
    };
    // If no subscriptions, return empty
    if (playerIds.length === 0 && mediaSourceIds.length === 0) {
      res.json([]);
      return;
    }
  }

  const posts = await prisma.post.findMany({
    where: {
      published: true,
      ...(safeCategory ? { category: safeCategory } : {}),
      AND: [
        // main person only: mentions do not count
        playerId ? { playerId } : {},
        favoritesFilter,
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    ...(cursor ? { skip: 1, cursor: { id: cursor as string } } : {}),
    include: postInclude(userId),
  });

  res.json(posts.map(toPostDto));
}));

// GET /posts/sitemap — lean rows for the web sitemaps (registered before /:slug).
//   ?cursor=<id>&limit=5000 → posts ordered by id after `cursor` (one sitemap chunk)
//   ?index=1                → one { cursor, lastModified } per 5000 posts (the sitemap index)
//   ?since=<ISO>            → posts of the last 48 h at most, newest first, with titles (news sitemap)
router.get("/sitemap", asyncHandler(async (req, res) => {
  const { cursor, index, since: rawSince, limit } = req.query;
  if (index) {
    const rows = await prisma.$queryRaw<{ chunk: bigint; lastId: string; lastModified: Date }[]>`
      SELECT (rn - 1) / ${SITEMAP_CHUNK} AS chunk, max(id) AS "lastId", max("updatedAt") AS "lastModified"
      FROM (SELECT id, "updatedAt", row_number() OVER (ORDER BY id) AS rn FROM "Post" WHERE published) t
      GROUP BY 1`;
    res.json(chunkIndex(rows.map((r) => ({ ...r, chunk: Number(r.chunk) }))));
    return;
  }
  const since = parseSince(rawSince);
  if (since) {
    const posts = await prisma.post.findMany({
      where: { published: true, createdAt: { gte: since } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: NEWS_MAX,
      select: newsSelect,
    });
    res.json(posts.map(toSitemapItem));
    return;
  }
  const posts = await prisma.post.findMany({
    where: { published: true, ...(typeof cursor === "string" && cursor ? { id: { gt: cursor } } : {}) },
    orderBy: { id: "asc" },
    take: parseLimit(limit),
    select: sitemapSelect,
  });
  res.json(posts.map(toSitemapItem));
}));

// GET /posts/:slug — one published post, same shape as a /posts item (used by the SSR post page)
router.get("/:slug", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  const post = await prisma.post.findFirst({
    where: { slug: req.params.slug as string, published: true },
    include: postInclude(req.userId),
  });
  if (!post) {
    res.status(404).json({ error: "not_found" });
    return;
  }
  res.json(toPostDto(post));
}));

// POST /posts/:id/like — toggle like
router.post("/:id/like", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const postId = req.params.id as string;
  const userId = req.userId!;

  const existing = await prisma.like.findUnique({
    where: { postId_userId: { postId, userId } },
  });

  if (existing) {
    await prisma.like.delete({ where: { id: existing.id } });
  } else {
    await prisma.like.create({ data: { postId, userId } });
  }

  const likeCount = await prisma.like.count({ where: { postId } });
  res.json({ liked: !existing, likeCount });
}));

export default router;
