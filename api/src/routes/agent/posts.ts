// api/src/routes/agent/posts.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { checkEditForPost, hideEnAfterEdit, parsePostBody, parsePostEdit, PostRefs, publishedOnUpsert, missingEnWhere } from "../../lib/agentPost";
import { isVideoUrl } from "../../lib/mediaHosts";
import { parseLimit } from "../../lib/paging";
import { postSlug } from "../../lib/slug";
import { Prisma } from "../../generated/prisma/client";
import { sendError } from "../../lib/httpError";
import { postPageTags, revalidateWeb } from "../../lib/revalidate";
import { pingIndexNow, postIndexUrls } from "../../lib/indexNow";
import { markMediaUsedLater, syncMediaUsageLater } from "../../lib/mediaUsage";

const router = Router();

/** After a post write: refresh the web's pages first, then tell search engines, so their crawler sees the new version. */
function announceLater(r: { tags: string[]; urls: string[] }): void {
  void revalidateWeb(r.tags).then(() => pingIndexNow(r.urls));
}

type Tx = Prisma.TransactionClient;

/** Resolve slugs → ids. Unknown slugs are an error so agents never silently lose links. */
async function resolveRefs(tx: Tx, refs: PostRefs) {
  const missing: string[] = [];
  const result: {
    playerIds?: string[];
    addPlayerIds?: string[];
    playerId?: string | null;
    mediaSourceId?: string | null;
    festivalId?: string | null;
    eventId?: string | null;
  } = {};

  if (refs.playerSlugs !== undefined) {
    const players = await tx.player.findMany({ where: { slug: { in: refs.playerSlugs } }, select: { id: true, slug: true } });
    const found = new Map(players.map((p) => [p.slug, p.id]));
    refs.playerSlugs.forEach((s) => { if (!found.has(s)) missing.push(`player:${s}`); });
    result.playerIds = refs.playerSlugs.map((s) => found.get(s)).filter((id): id is string => !!id);
  }
  if (refs.addPlayerSlugs !== undefined) {
    const players = await tx.player.findMany({ where: { slug: { in: refs.addPlayerSlugs } }, select: { id: true, slug: true } });
    const found = new Map(players.map((p) => [p.slug, p.id]));
    refs.addPlayerSlugs.forEach((s) => { if (!found.has(s)) missing.push(`player:${s}`); });
    result.addPlayerIds = refs.addPlayerSlugs.map((s) => found.get(s)).filter((id): id is string => !!id);
  }
  const one = async (
    slug: string | null | undefined,
    kind: string,
    find: (slug: string) => Promise<{ id: string } | null>,
  ): Promise<string | null | undefined> => {
    if (slug === undefined) return undefined;
    if (slug === null) return null;
    const row = await find(slug);
    if (!row) missing.push(`${kind}:${slug}`);
    return row?.id ?? null;
  };
  result.playerId = await one(refs.mainPlayerSlug, "player", (slug) => tx.player.findUnique({ where: { slug }, select: { id: true } }));
  result.mediaSourceId = await one(refs.mediaSourceSlug, "mediaSource", (slug) => tx.mediaSource.findUnique({ where: { slug }, select: { id: true } }));
  result.festivalId = await one(refs.festivalSlug, "festival", (slug) => tx.festival.findUnique({ where: { slug }, select: { id: true } }));
  result.eventId = await one(refs.eventSlug, "event", (slug) => tx.event.findUnique({ where: { slug }, select: { id: true } }));
  return { missing, ...result };
}

function relationData(r: Awaited<ReturnType<typeof resolveRefs>>) {
  const d: Record<string, unknown> = {};
  if (r.playerId !== undefined) d.playerId = r.playerId;
  if (r.mediaSourceId !== undefined) d.mediaSourceId = r.mediaSourceId;
  if (r.festivalId !== undefined) d.festivalId = r.festivalId;
  if (r.eventId !== undefined) d.eventId = r.eventId;
  return d;
}

async function setPlayers(tx: Tx, postId: string, playerIds: string[] | undefined) {
  if (playerIds === undefined) return;
  await tx.postPlayer.deleteMany({ where: { postId } });
  if (playerIds.length) {
    await tx.postPlayer.createMany({ data: playerIds.map((playerId) => ({ postId, playerId })), skipDuplicates: true });
  }
}

const fullInclude = {
  players: { select: { player: { select: { slug: true } } } },
  player: { select: { slug: true } },
  mediaSource: { select: { slug: true } },
  festival: { select: { slug: true } },
  event: { select: { slug: true } },
} as const;

const EXISTING_SELECT = { id: true, slug: true, origin: true, published: true, mediaUrls: true, imageCredit: true, posterUrl: true } as const;

/** A TG republish without media keeps the image we added to the post later (it has a credit; channel media never does). */
function keepAddedTgImage(existing: { origin: string; mediaUrls: string[]; imageCredit: string | null; posterUrl: string | null }, data: Record<string, unknown>): boolean {
  if (existing.origin !== "TG" || !existing.mediaUrls.length || !existing.imageCredit?.trim() || existing.posterUrl) return false;
  return Array.isArray(data.mediaUrls) && data.mediaUrls.length === 0;
}

/** Library assets a publish/patch body puts on the post: its media and a TG video cover. */
function usedUrls(data: Record<string, unknown>): string[] | undefined {
  const urls = [...((data.mediaUrls as string[] | undefined) ?? []), ...(typeof data.posterUrl === "string" ? [data.posterUrl] : [])];
  return urls.length ? urls : undefined;
}

// POST /agent/posts — publish or republish (upsert by notionPageId; legacy TG posts matched by TG slug)
router.post("/posts", asyncHandler(async (req, res) => {
  const parsed = parsePostBody(req.body ?? {}, "create");
  if ("error" in parsed) {
    sendError(res, 400, "invalid_body", parsed.error);
    return;
  }
  const { data, refs, date, tg } = parsed;
  const notionPageId = data.notionPageId as string;
  const origin = (data.origin as string | undefined) ?? "TG";

  const result = await prisma.$transaction(async (tx) => {
    const resolved = await resolveRefs(tx, refs);
    if (resolved.missing.length) return { error: `unknown: ${resolved.missing.join(", ")}` };

    const tgSlug = tg ? `tg-${tg.tgChannelId}-${tg.tgMessageId}` : null;
    const existing =
      (await tx.post.findFirst({ where: { notionPageId }, select: EXISTING_SELECT })) ??
      (tgSlug ? await tx.post.findUnique({ where: { slug: tgSlug }, select: EXISTING_SELECT }) : null);

    const scalar: Record<string, unknown> = { ...data, published: publishedOnUpsert(data.published as boolean | undefined, existing), ...relationData(resolved) };
    if (existing) {
      if (data.origin !== undefined && data.origin !== existing.origin) return { error: "origin cannot be changed" };
      if (keepAddedTgImage(existing, data)) {
        // a cover we added to a media-less TG post after publishing (posts edit): a republish of its card has none
        delete scalar.mediaUrls;
        delete scalar.imageCredit;
        delete scalar.mediaHiddenEn;
      }
      const before = await postPageTags(tx, existing.id);
      const urlsBefore = await postIndexUrls(tx, existing.id);
      const post = await tx.post.update({ where: { id: existing.id }, data: scalar, select: { id: true, slug: true } });
      await setPlayers(tx, post.id, resolved.playerIds);
      return { post, created: false, tags: [...before, ...(await postPageTags(tx, post.id))], urls: [...urlsBefore, ...(await postIndexUrls(tx, post.id))] };
    }

    const slug = tgSlug ?? postSlug((data.title as string) ?? "", notionPageId, data.titleEn as string | undefined);
    const post = await tx.post.create({
      data: {
        ...scalar,
        slug,
        origin: origin as "TG" | "WEB" | "DATA",
        category: (data.category as never) ?? "LIFE",
        ...(tg ?? {}),
        ...(date ? { createdAt: date } : {}),
      } as Prisma.PostUncheckedCreateInput,
      select: { id: true, slug: true },
    });
    await setPlayers(tx, post.id, resolved.playerIds);
    return { post, created: true, tags: await postPageTags(tx, post.id), urls: await postIndexUrls(tx, post.id) };
  });

  if ("error" in result) {
    sendError(res, 400, "invalid_body", result.error ?? "invalid request");
    return;
  }
  announceLater(result);
  markMediaUsedLater(prisma, result.post.id, usedUrls(data));
  res.status(result.created ? 201 : 200).json({ id: result.post.id, slug: result.post.slug, created: result.created });
}));

// PATCH /agent/posts/:slug — partial edit; published:false hides the post
router.patch("/posts/:slug", asyncHandler(async (req, res) => {
  const parsed = parsePostBody(req.body ?? {}, "update");
  if ("error" in parsed) {
    sendError(res, 400, "invalid_body", parsed.error);
    return;
  }
  const slug = req.params.slug as string;
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.post.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return { status: 404 as const, error: "Post not found" };
    const resolved = await resolveRefs(tx, parsed.refs);
    if (resolved.missing.length) return { status: 400 as const, error: `unknown: ${resolved.missing.join(", ")}` };
    const { notionPageId: _ignored, ...data } = parsed.data;
    const before = await postPageTags(tx, existing.id);
    const urlsBefore = await postIndexUrls(tx, existing.id);
    await tx.post.update({ where: { id: existing.id }, data: { ...data, ...relationData(resolved) } });
    await setPlayers(tx, existing.id, resolved.playerIds);
    return { status: 200 as const, id: existing.id, tags: [...before, ...(await postPageTags(tx, existing.id))], urls: [...urlsBefore, ...(await postIndexUrls(tx, existing.id))] };
  });
  if (result.status !== 200) {
    sendError(res, result.status, result.status === 404 ? "not_found" : "unknown_ref", result.error);
    return;
  }
  announceLater(result);
  markMediaUsedLater(prisma, result.id, usedUrls(parsed.data));
  res.json({ slug, ok: true });
}));

// PATCH /agent/posts/:slug/edit — corrections to a published post (texts, titles, players; mediaUrls of WEB/DATA posts
// and of TG posts without channel media — checkEditForPost).
// Visibility untouched.
router.patch("/posts/:slug/edit", asyncHandler(async (req, res) => {
  const parsed = parsePostEdit(req.body ?? {});
  if ("error" in parsed) {
    sendError(res, 400, "invalid_body", parsed.error);
    return;
  }
  const slug = req.params.slug as string;
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.post.findUnique({
      where: { slug },
      select: { id: true, origin: true, title: true, mediaUrls: true, imageCredit: true, posterUrl: true, mediaHiddenEn: true, hideEn: true },
    });
    if (!existing) return { status: 404 as const, error: "Post not found" };
    const invalid = checkEditForPost(parsed.data, existing);
    if (invalid) return { status: 400 as const, error: invalid, code: "invalid_body" };
    const resolved = await resolveRefs(tx, parsed.refs);
    if (resolved.missing.length) return { status: 400 as const, error: `unknown: ${resolved.missing.join(", ")}` };
    const before = await postPageTags(tx, existing.id);
    const urlsBefore = await postIndexUrls(tx, existing.id);
    const hideEn = hideEnAfterEdit(parsed.data, existing);
    await tx.post.update({ where: { id: existing.id }, data: { ...parsed.data, ...(hideEn === false ? { hideEn } : {}), ...relationData(resolved) } });
    await setPlayers(tx, existing.id, resolved.playerIds);
    // additions only: the rows the post has stay (a parallel edit adding another player is not lost)
    if (resolved.addPlayerIds?.length) {
      await tx.postPlayer.createMany({ data: resolved.addPlayerIds.map((playerId) => ({ postId: existing.id, playerId })), skipDuplicates: true });
    }
    return { status: 200 as const, id: existing.id, mediaBefore: [...(existing.mediaUrls ?? []), ...(existing.posterUrl ? [existing.posterUrl] : [])],
      mediaAfter: [...((parsed.data.mediaUrls as string[] | undefined) ?? existing.mediaUrls ?? []), ...(((parsed.data.posterUrl as string | undefined) ?? existing.posterUrl) ? [(parsed.data.posterUrl as string | undefined) ?? existing.posterUrl!] : [])], tags: [...before, ...(await postPageTags(tx, existing.id))], urls: [...urlsBefore, ...(await postIndexUrls(tx, existing.id))] };
  });
  if (result.status !== 200) {
    const code = "code" in result && result.code ? result.code : result.status === 404 ? "not_found" : "unknown_ref";
    sendError(res, result.status, code, result.error ?? "invalid request");
    return;
  }
  announceLater(result);
  if (parsed.data.mediaUrls !== undefined || parsed.data.posterUrl !== undefined) syncMediaUsageLater(prisma, result.id, result.mediaBefore, result.mediaAfter);
  res.json({ slug, ok: true });
}));

// GET /agent/posts?notionPageId=<id> — the post made from a Notion card ([] if none): `cards publish` checks it so a
// publish that died before the Notion update is not resent (the post may have been edited since)
// GET /agent/posts?missingEn=true[&limit=20] — posts to translate (oldest first)
// GET /agent/posts?withMedia=true[&since=<ISO>][&cursor=<id>][&limit=50] — published posts with images (not video
//   only), oldest first from `since` (inclusive): the English-version image check of old posts. { posts, next } — `next`
//   is the `cursor` of the next page (the last row's id; null = done). Paged on (createdAt, id): posts sharing one
//   createdAt never repeat a page.
router.get("/posts", asyncHandler(async (req, res) => {
  if (req.query.withMedia === "true") {
    const rawSince = typeof req.query.since === "string" ? req.query.since : undefined;
    const since = rawSince ? new Date(rawSince) : undefined;
    if (since && Number.isNaN(since.getTime())) {
      sendError(res, 400, "invalid_query", "since must be an ISO date");
      return;
    }
    const cursor = typeof req.query.cursor === "string" && req.query.cursor ? req.query.cursor : undefined;
    const limit = parseLimit(req.query.limit, 50, 100);
    const rows = await prisma.post.findMany({
      where: { published: true, NOT: { mediaUrls: { isEmpty: true } }, ...(since ? { createdAt: { gte: since } } : {}) },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: limit,
      ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
      select: { id: true, slug: true, origin: true, title: true, titleEn: true, textEn: true, mediaUrls: true, mediaHiddenEn: true, hideEn: true, createdAt: true },
    });
    const posts = rows
      .filter((p) => !p.mediaUrls.every(isVideoUrl))
      .map(({ textEn, id: _id, ...p }) => ({ ...p, images: p.mediaUrls.filter((u) => !isVideoUrl(u)), excerptEn: (textEn ?? "").slice(0, 300) }));
    res.json({ posts, next: rows.length === limit ? rows[rows.length - 1].id : null });
    return;
  }
  if (typeof req.query.notionPageId === "string" && req.query.notionPageId) {
    const posts = await prisma.post.findMany({
      where: { notionPageId: req.query.notionPageId },
      take: 1,
      select: { slug: true, published: true, origin: true },
    });
    res.json(posts);
    return;
  }
  if (req.query.missingEn !== "true") {
    sendError(res, 400, "invalid_query", "pass ?missingEn=true, ?withMedia=true or ?notionPageId=<id>");
    return;
  }
  const limit = parseLimit(req.query.limit, 20, 100);
  const posts = await prisma.post.findMany({
    where: missingEnWhere(),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit,
    select: { slug: true, origin: true, title: true, createdAt: true },
  });
  res.json(posts);
}));

// GET /agent/posts/:slug — full post including hidden ones
router.get("/posts/:slug", asyncHandler(async (req, res) => {
  const post = await prisma.post.findUnique({ where: { slug: req.params.slug as string }, include: fullInclude });
  if (!post) {
    sendError(res, 404, "not_found", "Post not found");
    return;
  }
  const { players, player, mediaSource, festival, event, ...rest } = post;
  res.json({
    ...rest,
    playerSlugs: players.map((p) => p.player.slug),
    mainPlayerSlug: player?.slug ?? null,
    mediaSourceSlug: mediaSource?.slug ?? null,
    festivalSlug: festival?.slug ?? null,
    eventSlug: event?.slug ?? null,
  });
}));

// GET /agent/recent?hours=72 — compact list of published posts for duplicate checks (newest RECENT_MAX)
const RECENT_MAX = 300;
router.get("/recent", asyncHandler(async (req, res) => {
  const hours = Math.max(1, Math.min(parseInt(String(req.query.hours ?? "72"), 10) || 72, 24 * 30));
  const since = new Date(Date.now() - hours * 3600_000);
  const posts = await prisma.post.findMany({
    where: { published: true, createdAt: { gte: since } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: RECENT_MAX,
    select: {
      slug: true, origin: true, title: true, text: true, sourceUrls: true, createdAt: true,
      players: { select: { player: { select: { slug: true } } } },
      player: { select: { slug: true } },
    },
  });
  res.json(posts.map((p) => ({
    slug: p.slug,
    origin: p.origin,
    title: p.title,
    excerpt: (p.text ?? "").slice(0, 200),
    sourceUrls: p.sourceUrls,
    playerSlugs: [...new Set([...p.players.map((x) => x.player.slug), ...(p.player ? [p.player.slug] : [])])],
    createdAt: p.createdAt,
  })));
}));

export default router;
