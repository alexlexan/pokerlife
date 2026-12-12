// api/src/routes/agent/streams.ts — registry of tracked Twitch/YouTube channels (tournaments, streamers, players)
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { channelKey, freeStreamSlug, parseStreamBody, pickRegistryMatch, streamNote, type StreamBody } from "../../lib/streams";
import { sendError } from "../../lib/httpError";
import { moveStreamFollowsToPlayer } from "../../lib/follows-move";

const router = Router();

const ROW_SELECT = {
  slug: true, kind: true, platform: true, channelId: true, handle: true, channelName: true, avatarUrl: true, lang: true,
  active: true, isLive: true, viewerCount: true, lastChecked: true,
  player: { select: { slug: true } }, festival: { select: { slug: true } },
} as const;

/** playerSlug/festivalSlug → ids; undefined = untouched, null = unlink. */
async function resolveLinks(b: StreamBody): Promise<{ playerId?: string | null; festivalId?: string | null } | { error: string }> {
  const out: { playerId?: string | null; festivalId?: string | null } = {};
  if (b.playerSlug !== undefined) {
    if (b.playerSlug === null) out.playerId = null;
    else {
      const p = await prisma.player.findUnique({ where: { slug: b.playerSlug }, select: { id: true } });
      if (!p) return { error: `unknown player: ${b.playerSlug}` };
      out.playerId = p.id;
    }
  }
  if (b.festivalSlug !== undefined) {
    if (b.festivalSlug === null) out.festivalId = null;
    else {
      const f = await prisma.festival.findUnique({ where: { slug: b.festivalSlug }, select: { id: true } });
      if (!f) return { error: `unknown festival: ${b.festivalSlug}` };
      out.festivalId = f.id;
    }
  }
  return out;
}

// GET /agent/streams — all tracked channels; `note` flags a YouTube @handle the checker could not find
router.get("/streams", asyncHandler(async (_req, res) => {
  const rows = await prisma.stream.findMany({ orderBy: [{ active: "desc" }, { kind: "asc" }, { channelName: "asc" }], select: ROW_SELECT });
  res.json(rows.map(({ player, festival, ...r }) => ({
    ...r, playerSlug: player?.slug ?? null, festivalSlug: festival?.slug ?? null, note: streamNote(r),
  })));
}));

// POST /agent/streams {url, kind, lang?, displayName?, avatarUrl?, playerSlug?, festivalSlug?} — upsert by channel
router.post("/streams", asyncHandler(async (req, res) => {
  const b = parseStreamBody(req.body ?? {}, "create");
  if ("error" in b) {
    sendError(res, 400, "invalid_body", b.error);
    return;
  }
  const links = await resolveLinks(b);
  if ("error" in links) {
    sendError(res, 400, "invalid_body", links.error);
    return;
  }
  const ch = b.channel!;
  const handle = "handle" in ch ? ch.handle : null;
  // a YouTube channel added by @handle may already be resolved to its UC… id
  // same channel by key, or (YouTube) by @handle — a resolved UC… row wins over a `handle:` row
  const existing = pickRegistryMatch(await prisma.stream.findMany({
    where: {
      platform: ch.platform,
      OR: [{ channelId: channelKey(ch) }, ...(handle ? [{ handle: { equals: handle, mode: "insensitive" as const } }] : [])],
    },
    select: { id: true, channelId: true, active: true },
  }));

  if (existing) {
    // re-adding an unresolved @handle clears its last miss, so the checker tries it on the next run
    const retry = existing.channelId.startsWith("handle:") ? { lastChecked: null } : {};
    const row = await prisma.$transaction(async (tx) => {
      const updated = await tx.stream.update({ where: { id: existing.id }, data: { active: true, ...b.data, ...links, ...retry }, select: { slug: true } });
      if (links.playerId) await moveStreamFollowsToPlayer(tx, existing.id, links.playerId);
      return updated;
    });
    res.json({ slug: row.slug, created: false });
    return;
  }
  const name = b.data.channelName ?? handle ?? channelKey(ch);
  const row = await prisma.stream.create({
    data: {
      slug: await freeStreamSlug(prisma, ch.platform, name),
      platform: ch.platform,
      channelId: channelKey(ch),
      handle,
      channelName: name,
      ...b.data,
      kind: b.data.kind!,
      ...links,
    },
    select: { slug: true },
  });
  res.status(201).json({ slug: row.slug, created: true });
}));

// PATCH /agent/streams/:slug {kind?, lang?, displayName?, avatarUrl?, playerSlug?, festivalSlug?, active?}
router.patch("/streams/:slug", asyncHandler(async (req, res) => {
  const b = parseStreamBody(req.body ?? {}, "update");
  if ("error" in b) {
    sendError(res, 400, "invalid_body", b.error);
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.stream.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Stream not found");
    return;
  }
  const links = await resolveLinks(b);
  if ("error" in links) {
    sendError(res, 400, "invalid_body", links.error);
    return;
  }
  const off = b.data.active === false ? { isLive: false, videoId: null, viewerCount: null, startedAt: null } : {};
  await prisma.$transaction(async (tx) => {
    await tx.stream.update({ where: { slug }, data: { ...b.data, ...links, ...off } });
    // followers of a channel that now belongs to a player follow the player (one card, one bell)
    if (links.playerId) await moveStreamFollowsToPlayer(tx, exists.id, links.playerId);
  });
  res.json({ slug, ok: true });
}));

// DELETE /agent/streams/:slug — stop tracking (active=false; the row stays)
router.delete("/streams/:slug", asyncHandler(async (req, res) => {
  const slug = req.params.slug as string;
  const exists = await prisma.stream.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Stream not found");
    return;
  }
  await prisma.stream.update({ where: { slug }, data: { active: false, isLive: false, videoId: null, viewerCount: null, startedAt: null } });
  res.json({ slug, active: false });
}));

export default router;
