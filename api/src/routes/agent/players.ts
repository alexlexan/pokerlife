// api/src/routes/agent/players.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parsePlayerBody, parseResults, manualResultKey, mergeAliases, planResults, resultWriteData, chooseFreeSlug, canReuseBySlug, mergeScalars } from "../../lib/agentPlayers";
import { slugify } from "../../lib/slug";
import { changedFields } from "../../lib/bulkSync";
import { Prisma } from "../../generated/prisma/client";
import { syncPlayerStreams } from "../../lib/streams";
import { sendError } from "../../lib/httpError";
import { TAG, playerPageTags, revalidateWeb } from "../../lib/revalidate";

const STREAM_FIELDS = ["twitchChannel", "youtubeChannel"];
const touchesStreams = (data: Record<string, unknown>) => STREAM_FIELDS.some((f) => f in data);
const STREAM_SELECT = { id: true, slug: true, nameEn: true, twitchChannel: true, youtubeChannel: true } as const;

const router = Router();

// GET /agent/players — index for matching names in news
router.get("/players", asyncHandler(async (_req, res) => {
  const players = await prisma.player.findMany({
    orderBy: { nameEn: "asc" },
    select: {
      // photoUrl stays: the data desk fills in players without a photo from this index
      slug: true, nameEn: true, nameRu: true, aliases: true, isActive: true, hendonmobId: true, tgChannel: true, xHandle: true, photoUrl: true,
    },
  });
  res.json(players);
}));

// POST /agent/players — upsert by hendonmobId, else by slug (given or from nameEn)
router.post("/players", asyncHandler(async (req, res) => {
  const parsed = parsePlayerBody(req.body ?? {}, "create");
  if ("error" in parsed) {
    sendError(res, 400, "invalid_body", parsed.error);
    return;
  }
  const data = parsed.data as Record<string, unknown> & { nameEn: string; hendonmobId?: string | null };
  const rawSlug = req.body?.slug;
  if (rawSlug !== undefined && rawSlug !== null && typeof rawSlug !== "string") {
    sendError(res, 400, "invalid_body", "slug must be a string");
    return;
  }
  const wantedSlug = slugify(typeof rawSlug === "string" && rawSlug ? rawSlug : data.nameEn);
  if (!wantedSlug) {
    sendError(res, 400, "invalid_body", "cannot build a slug from " + (rawSlug ? "slug" : "nameEn"));
    return;
  }

  const byHm = data.hendonmobId ? await prisma.player.findUnique({ where: { hendonmobId: data.hendonmobId } }) : null;
  const bySlug = byHm ? null : await prisma.player.findUnique({ where: { slug: wantedSlug } });
  const existing = byHm ?? (bySlug && canReuseBySlug(bySlug.hendonmobId, data.hendonmobId) ? bySlug : null);
  if (existing) {
    const player = await prisma.$transaction(async (tx) => {
      const p = await tx.player.update({ where: { id: existing.id }, data, select: STREAM_SELECT });
      if (touchesStreams(data)) await syncPlayerStreams(tx, p);
      return p;
    });
    void revalidateWeb(playerPageTags(player.slug));
    res.json({ slug: player.slug, created: false });
    return;
  }

  const similar = await prisma.player.findMany({ where: { slug: { startsWith: wantedSlug } }, select: { slug: true } });
  const slug = chooseFreeSlug(wantedSlug, new Set(similar.map((p) => p.slug)));
  const player = await prisma.$transaction(async (tx) => {
    const p = await tx.player.create({ data: { ...data, slug } as Prisma.PlayerUncheckedCreateInput, select: STREAM_SELECT });
    if (touchesStreams(data)) await syncPlayerStreams(tx, p);
    return p;
  });
  void revalidateWeb([TAG.players]);
  res.status(201).json({ slug: player.slug, created: true });
}));

// PATCH /agent/players/:slug — partial update (tgChannel, hendonmobId, names, aliases...)
router.patch("/players/:slug", asyncHandler(async (req, res) => {
  const parsed = parsePlayerBody(req.body ?? {}, "update");
  if ("error" in parsed) {
    sendError(res, 400, "invalid_body", parsed.error);
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.player.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  await prisma.$transaction(async (tx) => {
    const p = await tx.player.update({ where: { slug }, data: parsed.data, select: STREAM_SELECT });
    if (touchesStreams(parsed.data)) await syncPlayerStreams(tx, p);
  });
  void revalidateWeb(playerPageTags(slug));
  res.json({ slug, ok: true });
}));

// POST /agent/players/:slug/results { results: [...] } — append/update, never deletes
router.post("/players/:slug/results", asyncHandler(async (req, res) => {
  const parsed = parseResults(req.body?.results);
  if ("error" in parsed) {
    sendError(res, 400, "invalid_body", parsed.error);
    return;
  }
  const player = await prisma.player.findUnique({ where: { slug: req.params.slug as string }, select: { id: true } });
  if (!player) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }

  const eventSlugs = [...new Set(parsed.results.map((r) => r.eventSlug).filter((s): s is string => !!s))];
  const events = eventSlugs.length
    ? await prisma.event.findMany({ where: { slug: { in: eventSlugs } }, select: { id: true, slug: true } })
    : [];
  const eventIds = new Map(events.map((e) => [e.slug, e.id]));
  const unknownEvents = eventSlugs.filter((s) => !eventIds.has(s));
  if (unknownEvents.length) {
    sendError(res, 400, "invalid_body", `unknown eventSlug: ${unknownEvents.join(", ")}`);
    return;
  }

  const { created, updated } = await prisma.$transaction(async (tx) => {
    const manual = await tx.playerResult.findMany({
      where: { playerId: player.id, externalId: null },
      select: { id: true, date: true, position: true, prize: true, online: true, currency: true },
    });
    const manualById = new Map(manual.map((m) => [m.id, m]));
    const ids = parsed.results.map((r) => r.externalId).filter((x): x is string => !!x);
    const known = await tx.playerResult.findMany({
      where: { playerId: player.id, externalId: { in: ids } },
      select: {
        externalId: true, source: true, position: true, prize: true, prizeUsd: true, currency: true, date: true,
        tournamentName: true, online: true, seriesName: true, country: true, eventId: true,
      },
    });
    const knownById = new Map(known.map((k) => [k.externalId!, k]));
    const ops = planResults(
      parsed.results,
      manual.map((m) => ({ id: m.id, key: manualResultKey(m) })),
      new Set(knownById.keys()),
    );
    // PATCH semantics: fields not sent keep their stored values; defaults and event resolution only on create
    const creates: Prisma.PlayerResultCreateManyInput[] = [];
    let updated = 0;
    for (const op of ops) {
      if (op.kind === "create") {
        creates.push({ ...resultWriteData(op.result, null, eventIds), playerId: player.id } as Prisma.PlayerResultCreateManyInput);
      } else if (op.kind === "updateById") {
        const data = resultWriteData(op.result, manualById.get(op.id)!, eventIds);
        await tx.playerResult.update({ where: { id: op.id }, data });
        updated++;
      } else {
        // a re-sent Hendon Mob result is written only when something actually changed
        const row = knownById.get(op.externalId)!;
        const changed = changedFields(resultWriteData(op.result, row, eventIds), row);
        if (!Object.keys(changed).length) continue;
        await tx.playerResult.update({ where: { playerId_externalId: { playerId: player.id, externalId: op.externalId } }, data: changed });
        updated++;
      }
    }
    if (creates.length) await tx.playerResult.createMany({ data: creates });
    return { created: creates.length, updated };
  }, { timeout: 20_000 });
  void revalidateWeb(playerPageTags(req.params.slug as string));
  res.json({ created, updated });
}));

// DELETE /agent/players/:slug/results?source=HENDONMOB — used when the Hendon Mob link was wrong
router.delete("/players/:slug/results", asyncHandler(async (req, res) => {
  const source = req.query.source;
  if (source !== "HENDONMOB" && source !== "MANUAL") {
    sendError(res, 400, "invalid_body", "source must be HENDONMOB or MANUAL");
    return;
  }
  const player = await prisma.player.findUnique({ where: { slug: req.params.slug as string }, select: { id: true } });
  if (!player) {
    sendError(res, 404, "not_found", "Player not found");
    return;
  }
  const { count } = await prisma.playerResult.deleteMany({ where: { playerId: player.id, source } });
  void revalidateWeb(playerPageTags(req.params.slug as string));
  res.json({ deleted: count });
}));

// POST /agent/players/merge { keep, remove } — move everything to `keep`, delete `remove`
router.post("/players/merge", asyncHandler(async (req, res) => {
  const { keep, remove } = (req.body ?? {}) as { keep?: unknown; remove?: unknown };
  if (typeof keep !== "string" || typeof remove !== "string" || !keep || !remove || keep === remove) {
    sendError(res, 400, "invalid_body", "keep and remove must be two different slugs");
    return;
  }
  const [k, r] = await Promise.all([
    prisma.player.findUnique({ where: { slug: keep } }),
    prisma.player.findUnique({ where: { slug: remove } }),
  ]);
  if (!k || !r) {
    sendError(res, 404, "not_found", `not found: ${[!k && keep, !r && remove].filter(Boolean).join(", ")}`);
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.post.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    const links = await tx.postPlayer.findMany({ where: { playerId: r.id }, select: { postId: true } });
    if (links.length) {
      await tx.postPlayer.createMany({ data: links.map((l) => ({ postId: l.postId, playerId: k.id })), skipDuplicates: true });
    }
    await tx.postPlayer.deleteMany({ where: { playerId: r.id } });
    // same HM event already on the kept player = duplicate; drop it before moving the rest
    const keptExt = await tx.playerResult.findMany({ where: { playerId: k.id, externalId: { not: null } }, select: { externalId: true } });
    await tx.playerResult.deleteMany({ where: { playerId: r.id, externalId: { in: keptExt.map((x) => x.externalId!) } } });
    await tx.playerResult.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    const keptSubs = await tx.subscription.findMany({ where: { playerId: k.id }, select: { userId: true } });
    await tx.subscription.deleteMany({ where: { playerId: r.id, userId: { in: keptSubs.map((s) => s.userId) } } });
    await tx.subscription.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.story.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.stream.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.mediaAsset.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.market.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.marketOutcome.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    const videos = await tx.learnVideo.findMany({ where: { players: { some: { id: r.id } } }, select: { id: true } });
    for (const v of videos) await tx.learnVideo.update({ where: { id: v.id }, data: { players: { connect: { id: k.id } } }, select: { id: true } });
    const account = await tx.user.findUnique({ where: { playerId: r.id }, select: { id: true } });
    const keptAccount = await tx.user.findUnique({ where: { playerId: k.id }, select: { id: true } });
    if (account && !keptAccount) await tx.user.update({ where: { id: account.id }, data: { playerId: k.id } });

    await tx.player.delete({ where: { id: r.id } });
    const merged = await tx.player.update({
      where: { id: k.id },
      data: {
        aliases: mergeAliases(k, r),
        ...mergeScalars(k, r),
      },
      select: STREAM_SELECT,
    });
    // the removed player's streams moved above; keep only the merged profile's channels active
    await syncPlayerStreams(tx, merged);
  });
  // the removed player's posts moved to `keep`: the feeds and those posts' player links change too
  void revalidateWeb([...playerPageTags(keep, remove), TAG.posts, TAG.learnVideos]);
  res.json({ slug: keep, merged: remove });
}));

export default router;
