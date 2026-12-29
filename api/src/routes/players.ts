import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { joinMonthLeaders, monthRangeUTC, pickFields } from "../lib/aggregates";
import { afterDescNullsLast, parseCursor, parseLimit } from "../lib/paging";
import { Prisma } from "../generated/prisma/client";
import { toPostSummary } from "../lib/postDto";
import { SITEMAP_CACHE_CONTROL, SITEMAP_SLUGS_MAX } from "../lib/sitemap";
import { checkChannelFields, syncPlayerStreams, toPublicStream } from "../lib/streams";
import { sendError } from "../lib/httpError";
import { mediaUrlError } from "../lib/mediaHosts";
import { playerPageTags, revalidateWeb } from "../lib/revalidate";
import { normalizeTgChannelField } from "../lib/tgChannel";
import { playerTotals } from "../lib/playerTotals";

const router = Router();

/** Fields of a players-page tile (internal columns — aliases, region, HM ranks… — stay in /agent/players). */
const PLAYER_LIST_SELECT = {
  id: true,
  slug: true,
  nameEn: true,
  nameRu: true,
  country: true,
  flagEmoji: true,
  photoUrl: true,
  totalLive: true,
  totalEarnings: true,
} as const;

/** `?q=` of the players list: a case-insensitive match in the EN or RU name; empty → every player. */
function nameSearch(raw: unknown): Prisma.PlayerWhereInput | undefined {
  const q = typeof raw === "string" ? raw.trim().slice(0, 100) : "";
  return q ? { OR: [{ nameEn: { contains: q, mode: "insensitive" } }, { nameRu: { contains: q, mode: "insensitive" } }] } : undefined;
}

// GET /players?limit=60&cursor=<id>&q= — by total earnings (live + online, Player.totalEarnings), paged; `q` searches the names
router.get("/", asyncHandler(async (req, res) => {
  const take = parseLimit(req.query.limit, 60, 200);
  const cursor = parseCursor(req.query.cursor);
  // keyset paging by hand (lib/paging.ts afterDescNullsLast): totalEarnings is nullable
  const from = cursor ? await prisma.player.findUnique({ where: { id: cursor }, select: { id: true, totalEarnings: true } }) : null;
  if (cursor && !from) {
    res.json([]);
    return;
  }
  const search = nameSearch(req.query.q);
  const after = from ? (afterDescNullsLast("totalEarnings", from.totalEarnings, from.id, "asc") as Prisma.PlayerWhereInput) : undefined;
  const players = await prisma.player.findMany({
    where: { AND: [search ?? {}, after ?? {}] },
    orderBy: [{ totalEarnings: { sort: "desc", nulls: "last" } }, { id: "asc" }],
    take,
    select: PLAYER_LIST_SELECT,
  });
  const ids = players.map((p) => p.id);
  // place in the all-time earnings ranking, live + online (also for search hits, which are not a ranked page)
  const ranks = ids.length
    ? await prisma.$queryRaw<{ id: string; rank: number }[]>`
        SELECT id, rank::int AS rank FROM (
          SELECT id, RANK() OVER (ORDER BY "totalEarnings" DESC NULLS LAST) AS rank FROM "Player"
        ) r WHERE id IN (${Prisma.join(ids)})`
    : [];
  const rankOf = new Map(ranks.map((r) => [r.id, r.rank]));
  res.json(players.map((p) => ({ ...p, rank: rankOf.get(p.id) ?? null })));
}));

// GET /players/count?q= — how many players the list has in all (the list itself comes page by page). Before /:slug.
router.get("/count", asyncHandler(async (req, res) => {
  res.json({ total: await prisma.player.count({ where: nameSearch(req.query.q) }) });
}));

/** Player fields of the home «Игрок месяца» tile. */
const MONTH_PLAYER_SELECT = {
  id: true,
  slug: true,
  nameEn: true,
  nameRu: true,
  country: true,
  flagEmoji: true,
  photoUrl: true,
  totalLive: true,
  totalEarnings: true,
} as const;

// GET /players/month — «Игрок месяца»: the top 5 by a calendar month's (UTC) live USD prizes across all players,
// best first, each with `monthEarnings`, `monthCashes` and `monthBest` (the biggest cash). The month is the current
// one (`period: "current"`); nobody cashed yet → the previous month (`"previous"`); nobody then either → the
// all-time live leader (`"allTime"`, `month` and `monthEarnings` null). Registered before /:slug.
router.get("/month", asyncHandler(async (_req, res) => {
  res.setHeader("Cache-Control", "public, s-maxage=300");
  const now = new Date();
  for (const [period, offset] of [["current", 0], ["previous", -1]] as const) {
    const { gte, lt, month } = monthRangeUTC(now, offset);
    const monthCashes = { date: { gte, lt }, online: false, prizeUsd: { gt: 0 } };
    const sums = await prisma.playerResult.groupBy({
      by: ["playerId"],
      where: monthCashes,
      _sum: { prizeUsd: true },
      _count: { _all: true },
      orderBy: [{ _sum: { prizeUsd: "desc" } }, { playerId: "asc" }],
      take: 5,
    });
    if (!sums.length) continue;
    const ids = sums.map((s) => s.playerId);
    const [players, cashes] = await Promise.all([
      prisma.player.findMany({ where: { id: { in: ids } }, select: MONTH_PLAYER_SELECT }),
      prisma.playerResult.findMany({
        where: { ...monthCashes, playerId: { in: ids } },
        orderBy: [{ prizeUsd: "desc" }, { id: "asc" }],
        select: { playerId: true, tournamentName: true, seriesName: true, position: true, prizeUsd: true },
      }),
    ]);
    res.json(joinMonthLeaders(sums, players, cashes).map((p) => ({ ...p, period, month })));
    return;
  }
  const leader = await prisma.player.findFirst({
    where: { totalEarnings: { not: null } },
    orderBy: [{ totalEarnings: "desc" }, { id: "asc" }],
    select: MONTH_PLAYER_SELECT,
  });
  res.json(leader ? [{ ...leader, monthEarnings: null, monthCashes: 0, monthBest: null, period: "allTime", month: null }] : []);
}));

/** Not an empty profile (earnings, results, posts or a bio); the web puts noindex on the rest (isEmptyProfile). */
const PLAYER_WITH_CONTENT: Prisma.PlayerWhereInput = {
  OR: [
    { totalEarnings: { gt: 0 } },
    { results: { some: {} } },
    { posts: { some: { published: true } } },
    { postLinks: { some: { post: { published: true } } } },
    { bio: { not: null } },
    { bioRu: { not: null } },
  ],
};

// GET /players/sitemap — players for the web sitemap, without empty profiles (registered before /:slug)
router.get("/sitemap", asyncHandler(async (_req, res) => {
  const players = await prisma.player.findMany({
    where: PLAYER_WITH_CONTENT,
    orderBy: { id: "asc" },
    take: SITEMAP_SLUGS_MAX,
    select: { slug: true, updatedAt: true, photoUrl: true },
  });
  res.setHeader("Cache-Control", SITEMAP_CACHE_CONTROL);
  res.json(players);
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

// GET /players/x-accounts — X handles the parser reads (internal): players first (they get the budget first), then
// active media sources; each list in a stable order so the parser's query groups do not reshuffle between polls
router.get("/x-accounts", requireSyncSecret, asyncHandler(async (_req, res) => {
  const [players, sources] = await Promise.all([
    prisma.player.findMany({ where: { xHandle: { not: null } }, select: { xHandle: true, slug: true }, orderBy: { xHandle: "asc" } }),
    prisma.mediaSource.findMany({ where: { xHandle: { not: null }, active: true }, select: { xHandle: true, slug: true, avatarUrl: true }, orderBy: { xHandle: "asc" } }),
  ]);
  res.json([
    ...players.map((p) => ({ handle: p.xHandle!, playerSlug: p.slug })),
    ...sources.map((s) => ({ handle: s.xHandle!, mediaSourceSlug: s.slug, ...(s.avatarUrl ? {} : { needsAvatar: true }) })),
  ]);
}));

// POST /players/x-accounts/avatar { mediaSourceSlug, avatarUrl } — the X reader gives a media source without an avatar
// its X profile picture (stored on our CDN). Never replaces an avatar that is already set (by hand or earlier).
router.post("/x-accounts/avatar", requireSyncSecret, asyncHandler(async (req, res) => {
  const { mediaSourceSlug, avatarUrl } = (req.body ?? {}) as { mediaSourceSlug?: unknown; avatarUrl?: unknown };
  if (typeof mediaSourceSlug !== "string" || typeof avatarUrl !== "string") {
    sendError(res, 400, "invalid_body", "mediaSourceSlug and avatarUrl are required strings");
    return;
  }
  const bad = mediaUrlError("avatarUrl", avatarUrl);
  if (bad) {
    sendError(res, 400, "invalid_body", bad);
    return;
  }
  const { count } = await prisma.mediaSource.updateMany({ where: { slug: mediaSourceSlug, avatarUrl: null }, data: { avatarUrl } });
  res.json({ mediaSourceSlug, updated: count === 1 });
}));

/**
 * Player columns of the public profile. Internal ones stay out: aliases, region, isActive, lastActiveAt,
 * Hendon Mob / GPI ranks and hendonmobUrl (the web builds the HM link from hendonmobId) — agents read
 * those via /agent/players.
 */
const PLAYER_PROFILE_SELECT = {
  id: true,
  slug: true,
  nameEn: true,
  nameRu: true,
  country: true,
  flagEmoji: true,
  bio: true,
  bioRu: true,
  photoUrl: true,
  tgChannel: true,
  twitchChannel: true,
  youtubeChannel: true,
  hendonmobId: true,
  totalLive: true,
  totalOnline: true,
  totalEarnings: true,
  bestCash: true,
  city: true,
  titles: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** Results shown inline on the profile; older ones come from GET /players/:slug/results. */
const RESULTS_YEARS = 2;

// GET /players/:slug — profile with the last 2 years of results and all-time result stats
router.get("/:slug", asyncHandler(async (req, res) => {
  const since = new Date();
  since.setUTCFullYear(since.getUTCFullYear() - RESULTS_YEARS);
  const player = await prisma.player.findUnique({
    where: { slug: req.params.slug as string },
    select: {
      ...PLAYER_PROFILE_SELECT,
      results: {
        where: { OR: [{ date: { gte: since } }, { date: null }] },
        orderBy: [{ date: { sort: "desc", nulls: "last" } }, { id: "desc" }],
      },
      streams: { where: { active: true } },
      _count: { select: { subscriptions: true } },
    },
  });
  if (!player) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  // only posts where the player is the main person; a mere mention does not put a post on their page
  const postWhere = { published: true, playerId: player.id };
  const live = { playerId: player.id, online: false };
  const [posts, postsCount, resultsTotal, onlineResultsTotal, finalTablesTotal, bestResult, byYear, above, onlineSum] = await Promise.all([
    prisma.post.findMany({
      where: postWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 30,
      select: { id: true, slug: true, category: true, origin: true, title: true, titleEn: true, untitled: true, text: true, textEn: true, mediaUrls: true, posterUrl: true, mediaHiddenEn: true, hideEn: true, createdAt: true, likeCount: true, commentCount: true },
    }),
    prisma.post.count({ where: postWhere }),
    prisma.playerResult.count({ where: live }),
    prisma.playerResult.count({ where: { playerId: player.id, online: true } }),
    prisma.playerResult.count({ where: { ...live, position: { gte: 1, lte: 9 } } }),
    // best of ALL results: a player's biggest score is often online (GGMillion$, Venom) and Hendon Mob has no online
    prisma.playerResult.findFirst({
      where: { playerId: player.id, prizeUsd: { gt: 0 } },
      orderBy: [{ prizeUsd: "desc" }, { id: "asc" }],
    }),
    prisma.$queryRaw<{ year: number; total: number }[]>`
      SELECT EXTRACT(YEAR FROM "date")::int AS year, COALESCE(SUM("prizeUsd"), 0)::float8 AS total
      FROM "PlayerResult"
      WHERE "playerId" = ${player.id} AND "online" = false AND "date" IS NOT NULL
      GROUP BY 1 ORDER BY 1`,
    player.totalEarnings != null ? prisma.player.count({ where: { totalEarnings: { gt: player.totalEarnings } } }) : Promise.resolve(null),
    prisma.playerResult.aggregate({ where: { playerId: player.id, online: true }, _sum: { prizeUsd: true } }),
  ]);
  const { _count, ...rest } = player;
  const now = new Date();
  res.json({
    ...rest,
    ...playerTotals(rest, onlineSum._sum.prizeUsd, bestResult?.prizeUsd ?? null),
    // a live flag the checker has not confirmed for 10 min reads as offline; `lastChecked` stays internal (as on /streams)
    streams: rest.streams.map((s) => toPublicStream(s, now)),
    followersCount: _count.subscriptions,
    postsCount,
    posts: posts.map((p) => toPostSummary(p)),
    // all-time, while `results` holds only the last RESULTS_YEARS years
    resultsTotal,
    onlineResultsTotal,
    finalTablesTotal,
    bestResult,
    earningsByYear: byYear,
    rank: above == null ? null : above + 1,
  });
}));

// GET /players/:slug/followers — { followersCount } live (the profile itself is cached for minutes); never cached
router.get("/:slug/followers", asyncHandler(async (req, res) => {
  res.setHeader("Cache-Control", "private, no-store");
  const player = await prisma.player.findUnique({
    where: { slug: req.params.slug as string },
    select: { _count: { select: { subscriptions: true } } },
  });
  if (!player) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  res.json({ followersCount: player._count.subscriptions });
}));

// GET /players/:slug/results?online=false&cursor=<id>&limit=100 — full result history, newest first
router.get("/:slug/results", asyncHandler(async (req, res) => {
  const player = await prisma.player.findUnique({ where: { slug: req.params.slug as string }, select: { id: true } });
  if (!player) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  const cursor = parseCursor(req.query.cursor);
  // keyset paging by hand (lib/paging.ts afterDescNullsLast): date is nullable
  const from = cursor
    ? await prisma.playerResult.findFirst({ where: { id: cursor, playerId: player.id }, select: { id: true, date: true } })
    : null;
  if (cursor && !from) {
    res.json([]);
    return;
  }
  const after = from ? (afterDescNullsLast("date", from.date, from.id, "desc") as Prisma.PlayerResultWhereInput) : {};
  const results = await prisma.playerResult.findMany({
    where: { playerId: player.id, online: req.query.online === "true", ...after },
    orderBy: [{ date: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    take: parseLimit(req.query.limit, 100, 500),
  });
  res.json(results);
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
    sendError(res, 400, "invalid_body", picked.error);
    return;
  }
  const channelError = checkChannelFields(picked.data as Record<string, unknown>);
  if (channelError) {
    sendError(res, 400, "invalid_body", channelError);
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.player.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  // the player's Twitch/YouTube fields are mirrored into PLAYER streams in the same transaction
  const touchesStreams = "twitchChannel" in picked.data || "youtubeChannel" in picked.data;
  const player = await prisma.$transaction(async (tx) => {
    const p = await tx.player.update({ where: { slug }, data: normalizeTgChannelField(picked.data) });
    if (touchesStreams) await syncPlayerStreams(tx, p);
    return p;
  });
  void revalidateWeb(playerPageTags(slug));
  res.json(player);
}));

export default router;
