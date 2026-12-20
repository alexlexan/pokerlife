import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, optionalAuth, AuthRequest } from "../middleware/auth";
import { Prisma, PostCategory } from "../generated/prisma/client";
import { NEWS_FEED_WHERE, parseIds, parseLang, postDetailSelect, postSummarySelect, toPostDetail, toPostSummary } from "../lib/postDto";
import { NEWS_MAX, SITEMAP_CACHE_CONTROL, SITEMAP_CHUNK, chunkIndex, isThinPost, newsSelect, parseLimit, parseSince, sitemapSelect, toSitemapItem } from "../lib/sitemap";
import { sendError } from "../lib/httpError";
import { parseCursor } from "../lib/paging";

const VALID_CATEGORIES = new Set<string>([
  "EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS",
]);

const router = Router();

/** Max ids per GET /posts/stats call (a few feed pages). */
const STATS_IDS_MAX = 100;

/** Lists are the same for every viewer: shared caches may keep them briefly unless the request is personal. */
function cacheList(req: AuthRequest, res: Response) {
  res.vary("Authorization");
  if (!req.headers.authorization) res.setHeader("Cache-Control", "public, s-maxage=30, stale-while-revalidate=120");
  else res.setHeader("Cache-Control", "private, no-store");
}

// GET /posts?category=LIFE&limit=20&cursor=...&favorites=true&from=social|players|news&lang=ru|en — summaries (excerpts, no viewer state;
// `likedByMe` and live counters come from GET /posts/stats). Only `favorites` needs the token.
router.get("/", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  cacheList(req, res);
  const { category, limit = "20", favorites } = req.query;
  if (Array.isArray(req.query.cursor)) {
    sendError(res, 400, "invalid_query", "cursor must be a single value");
    return;
  }
  const cursor = parseCursor(req.query.cursor);
  const rawPlayerId = req.query.playerId;
  const playerId = typeof rawPlayerId === "string" ? rawPlayerId : Array.isArray(rawPlayerId) && typeof rawPlayerId[0] === "string" ? rawPlayerId[0] : undefined;
  const userId = req.userId;
  // The home page splits posts in two: the «Лента» strip (short social posts) and «Новости» (the news feed).
  // from=social — the strip: every TG/X post published as is (players' and media channels, X accounts);
  // from=players — the strip's «Игроки» tab: only posts whose author is a player; from=news — our articles
  // — lib/postDto.ts NEWS_FEED_WHERE.
  const from = req.query.from;
  const fromFilter: Prisma.PostWhereInput =
    from === "social"
      ? { origin: "TG" }
      : from === "players"
        ? { origin: "TG", playerId: { not: null } }
        : from === "news"
          ? NEWS_FEED_WHERE
          : {};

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

  const lang = parseLang(req.query.lang);
  const posts = await prisma.post.findMany({
    where: {
      published: true,
      // a post that means nothing without its Russian-text images (mediaHiddenEn) stays out of the English feeds
      ...(lang === "en" ? { hideEn: false } : {}),
      ...(safeCategory ? { category: safeCategory } : {}),
      AND: [
        // main person only: mentions do not count
        playerId ? { playerId } : {},
        fromFilter,
        favoritesFilter,
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    select: postSummarySelect,
  });

  res.json(posts.map((p) => toPostSummary(p, lang)));
}));

// GET /posts/stats?ids=a,b,c — live counters of these posts + the viewer's like (false for a guest):
// { stats: [{ id, likeCount, commentsCount, likedByMe }] }. Lists and post pages are cached (SSR, shared caches),
// so the web reads the numbers from here after hydration; never cached anywhere.
router.get("/stats", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const ids = parseIds(req.query.ids, STATS_IDS_MAX);
  if (!ids.length) {
    res.json({ stats: [] });
    return;
  }
  const userId = req.userId;
  const [posts, likes] = await Promise.all([
    prisma.post.findMany({
      where: { id: { in: ids }, published: true },
      select: { id: true, likeCount: true, commentCount: true },
    }),
    userId ? prisma.like.findMany({ where: { userId, postId: { in: ids } }, select: { postId: true } }) : Promise.resolve([]),
  ]);
  const liked = new Set(likes.map((l) => l.postId));
  const byId = new Map(posts.map((p) => [p.id, p]));
  res.json({
    stats: ids.flatMap((id) => {
      const p = byId.get(id);
      return p ? [{ id, likeCount: p.likeCount, commentsCount: p.commentCount, likedByMe: liked.has(id) }] : [];
    }),
  });
}));

// GET /posts/sitemap — lean rows for the web sitemaps (registered before /:slug).
//   ?cursor=<id>&limit=5000 → posts ordered by id after `cursor` (one sitemap chunk)
//   ?index=1                → one { cursor, lastModified } per 5000 posts (the sitemap index)
//   ?since=<ISO>            → posts of the last 48 h at most, newest first, with titles (news sitemap)
router.get("/sitemap", asyncHandler(async (req, res) => {
  const { cursor, index, since: rawSince, limit } = req.query;
  if (Array.isArray(cursor)) {
    sendError(res, 400, "invalid_query", "cursor must be a single value");
    return;
  }
  res.setHeader("Cache-Control", SITEMAP_CACHE_CONTROL);
  if (index === "1" || index === "true") {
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
    res.json(posts.filter((p) => !isThinPost(p)).map(toSitemapItem));
    return;
  }
  const posts = await prisma.post.findMany({
    where: { published: true, ...(typeof cursor === "string" && cursor ? { id: { gt: cursor } } : {}) },
    orderBy: { id: "asc" },
    take: parseLimit(limit),
    select: sitemapSelect,
  });
  // thin posts are skipped: a chunk may hold fewer than SITEMAP_CHUNK urls (the cursor walks ids, not urls)
  res.json(posts.filter((p) => !isThinPost(p)).map(toSitemapItem));
}));

// GET /posts/:slug — one published post with the full text (the post page, the feed modal) + the viewer's like
router.get("/:slug", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId;
  const post = await prisma.post.findFirst({
    where: { slug: req.params.slug as string, published: true },
    select: { ...postDetailSelect, ...(userId ? { likes: { where: { userId }, select: { id: true } } } : {}) },
  });
  if (!post) {
    sendError(res, 404, "not_found", "Post not found");
    return;
  }
  const { likes, ...rest } = post as typeof post & { likes?: unknown[] };
  res.json(toPostDetail(rest, Boolean(likes?.length)));
}));

// POST /posts/:id/like — toggle like; the counter moves in the same transaction
router.post("/:id/like", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) {
    sendError(res, 403, "banned", "You are banned from liking");
    return;
  }
  const postId = req.params.id as string;
  const userId = req.userId!;
  const post = await prisma.post.findFirst({ where: { id: postId, published: true }, select: { id: true } });
  if (!post) {
    sendError(res, 404, "not_found", "Post not found");
    return;
  }

  const toggle = () =>
    prisma.$transaction(async (tx) => {
      const removed = await tx.like.deleteMany({ where: { postId, userId } });
      if (!removed.count) await tx.like.create({ data: { postId, userId } });
      const liked = removed.count === 0;
      const { likeCount } = await tx.post.update({
        where: { id: postId },
        data: { likeCount: liked ? { increment: 1 } : { decrement: removed.count } },
        select: { likeCount: true },
      });
      return { liked, likeCount };
    });

  // A parallel request may like it first (unique postId+userId → P2002): toggle again on the new state.
  for (let attempt = 1; ; attempt++) {
    try {
      res.json(await toggle());
      return;
    } catch (e) {
      if (attempt >= 3 || !(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
}));

export default router;
