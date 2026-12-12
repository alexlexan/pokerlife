// api/src/routes/agent/channels.ts
import { z } from "zod";
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { oneOf, parseFields } from "../../lib/fields";
import { movePostsWhere } from "../../lib/agentPlayers";
import { sendError } from "../../lib/httpError";
import { normalizeTgChannel } from "../../lib/tgChannel";

const router = Router();
const clean = (u: string) => normalizeTgChannel(u) ?? "";
/** Players whose tgChannel is the username (stored normalized — see lib/tgChannel — so plain equality). */
const channelMatch = (username: string) => ({ tgChannel: username });

/**
 * POST /agent/channels
 * { username, playerSlug } → channel belongs to the player
 * { username, mediaSource: { slug, name?, avatarUrl?, description?, mode? } } → channel belongs to a media source
 * movePosts: true → posts of the previous owner from this channel move to the new owner
 */
router.post("/channels", asyncHandler(async (req, res) => {
  const shape = z.object({
    username: z.string().optional(),
    playerSlug: z.string().min(1).optional(),
    mediaSource: z.record(z.string(), z.unknown()).optional(),
    movePosts: z.boolean().optional(),
    tgChannelId: z.string().optional(),
  }).safeParse(req.body ?? {});
  if (!shape.success) {
    sendError(res, 400, "invalid_body", "username/playerSlug/tgChannelId: strings, mediaSource: an object, movePosts: a boolean");
    return;
  }
  const body = shape.data;
  if (typeof body.username !== "string" || !body.username || (!body.playerSlug && !body.mediaSource) || (body.playerSlug && body.mediaSource)) {
    sendError(res, 400, "invalid_body", "username and exactly one of playerSlug / mediaSource are required");
    return;
  }
  if (body.movePosts && (typeof body.tgChannelId !== "string" || !body.tgChannelId)) {
    sendError(res, 400, "invalid_body", "tgChannelId is required with movePosts");
    return;
  }
  const username = clean(body.username);
  if (!username) {
    sendError(res, 400, "invalid_body", "username is empty");
    return;
  }
  const ms = body.mediaSource
    ? parseFields(body.mediaSource, { name: "string", avatarUrl: "mediaUrl", description: "string", mode: oneOf(["VERBATIM", "REWRITE"] as const) }, ["name", "mode"])
    : null;
  if (ms && "error" in ms) {
    sendError(res, 400, "invalid_body", `mediaSource.${ms.error}`);
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const prevPlayers = await tx.player.findMany({ where: channelMatch(username), select: { id: true } });
    const prevPlayerIds = prevPlayers.map((p) => p.id);
    const prevSource = await tx.mediaSource.findUnique({ where: { tgChannel: username }, select: { id: true } });

    let owner: { playerId?: string; mediaSourceId?: string };
    if (body.playerSlug) {
      const player = await tx.player.findUnique({ where: { slug: body.playerSlug }, select: { id: true } });
      if (!player) return { error: `unknown player:${body.playerSlug}` };
      if (prevSource) await tx.mediaSource.update({ where: { id: prevSource.id }, data: { tgChannel: null } });
      await tx.player.updateMany({ where: { id: { in: prevPlayerIds.filter((id) => id !== player.id) } }, data: { tgChannel: null } });
      await tx.player.update({ where: { id: player.id }, data: { tgChannel: username } });
      owner = { playerId: player.id };
    } else {
      const slug = body.mediaSource!.slug;
      if (typeof slug !== "string" || !slug) return { error: "mediaSource.slug is required" };
      await tx.player.updateMany({ where: { id: { in: prevPlayerIds } }, data: { tgChannel: null } });
      if (prevSource) {
        const other = await tx.mediaSource.findUnique({ where: { slug }, select: { id: true } });
        if (!other || other.id !== prevSource.id) await tx.mediaSource.update({ where: { id: prevSource.id }, data: { tgChannel: null } });
      }
      const data = { ...(ms && "data" in ms ? ms.data : {}), tgChannel: username, active: true };
      const existing = await tx.mediaSource.findUnique({ where: { slug }, select: { id: true } });
      const source = existing
        ? await tx.mediaSource.update({ where: { slug }, data, select: { id: true } })
        : await tx.mediaSource.create({ data: { ...data, slug, name: (data as { name?: string }).name ?? username }, select: { id: true } });
      owner = { mediaSourceId: source.id };
    }

    let movedPosts = 0;
    if (body.movePosts) {
      const prevOwners = [
        ...prevPlayerIds.map((id) => ({ playerId: id })),
        ...(prevSource ? [{ mediaSourceId: prevSource.id }] : []),
      ];
      const filters = prevOwners.map((o) => movePostsWhere(body.tgChannelId as string, o)!);
      const moved = await tx.post.updateMany({
        where: { slug: { startsWith: "tg-" }, OR: filters },
        data: owner.playerId ? { playerId: owner.playerId, mediaSourceId: null } : { mediaSourceId: owner.mediaSourceId!, playerId: null },
      });
      movedPosts = moved.count;
    }
    return { ok: true as const, movedPosts };
  });

  if ("error" in result) {
    sendError(res, 400, "invalid_body", result.error ?? "invalid request");
    return;
  }
  res.json({ username, ...result });
}));

// DELETE /agent/channels/:username — stop reading the channel; published posts stay
router.delete("/channels/:username", asyncHandler(async (req, res) => {
  const username = clean(req.params.username as string);
  const players = await prisma.player.updateMany({ where: channelMatch(username), data: { tgChannel: null } });
  const sources = await prisma.mediaSource.updateMany({ where: { tgChannel: username }, data: { active: false } });
  res.json({ username, players: players.count, mediaSources: sources.count });
}));

export default router;
