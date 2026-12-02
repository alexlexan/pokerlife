// api/src/routes/agent/media.ts
import { Router, type Response } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parseFields, oneOf } from "../../lib/fields";
import { sendError } from "../../lib/httpError";

const router = Router();

const MEDIA_FIELDS = {
  url: "mediaUrl", sourceUrl: "string", credit: "string", kind: oneOf(["PHOTO", "GENERATED"] as const),
  tags: "strings", width: "int", height: "int", usedInPostIds: "strings",
} as const;

/** Fields an agent may correct on an existing library row (PATCH): size, tags, credit, source. */
const PATCH_FIELDS = { width: "int", height: "int", tags: "strings", credit: "string", sourceUrl: "string" } as const;

/** playerSlug / festivalSlug → ids. Unknown slug → 400 (sent here; returns null). Absent → no change. */
async function resolveMediaRefs(body: Record<string, unknown>, res: Response) {
  const player = typeof body.playerSlug === "string" ? await prisma.player.findUnique({ where: { slug: body.playerSlug }, select: { id: true } }) : null;
  const festival = typeof body.festivalSlug === "string" ? await prisma.festival.findUnique({ where: { slug: body.festivalSlug }, select: { id: true } }) : null;
  if (typeof body.playerSlug === "string" && !player) {
    sendError(res, 400, "unknown_ref", `unknown player:${body.playerSlug}`);
    return null;
  }
  if (typeof body.festivalSlug === "string" && !festival) {
    sendError(res, 400, "unknown_ref", `unknown festival:${body.festivalSlug}`);
    return null;
  }
  return { ...(player ? { playerId: player.id } : {}), ...(festival ? { festivalId: festival.id } : {}) };
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/;

// GET /agent/media?player=slug&festival=slug&tag=x&kind=PHOTO|GENERATED&minWidth=1200&unused=true&since=2026-01-01&url=…&noSize=true&limit=20
// noSize=true: only rows whose width is unknown (nr-admin media backfill-dims).
// Ranked for the photo-editor: unused first, then larger width, then newer. Each item carries usedCount.
router.get("/media", asyncHandler(async (req, res) => {
  const { player, festival, tag, kind, minWidth, unused, since, url, noSize } = req.query as Record<string, string | undefined>;
  const take = Math.max(1, Math.min(parseInt(String(req.query.limit ?? "20"), 10) || 20, 100));
  const minW = minWidth === undefined ? undefined : parseInt(minWidth, 10);
  if (minWidth !== undefined && (!Number.isInteger(minW) || (minW as number) < 0)) {
    sendError(res, 400, "invalid_query", "minWidth must be a non-negative integer");
    return;
  }
  if (kind !== undefined && kind !== "PHOTO" && kind !== "GENERATED") {
    sendError(res, 400, "invalid_query", "kind must be PHOTO or GENERATED");
    return;
  }
  const sinceDate = since === undefined ? undefined : new Date(since);
  if (since !== undefined && (!ISO_DAY.test(since) || Number.isNaN(sinceDate!.getTime()))) {
    sendError(res, 400, "invalid_query", "since must be an ISO date like 2026-01-01");
    return;
  }
  const rows = await prisma.mediaAsset.findMany({
    where: {
      ...(player ? { player: { slug: player } } : {}),
      ...(festival ? { festival: { slug: festival } } : {}),
      ...(tag ? { tags: { has: tag } } : {}),
      ...(kind ? { kind } : {}),
      ...(minW !== undefined ? { width: { gte: minW } } : noSize === "true" ? { width: null } : {}),
      ...(unused === "true" ? { usedInPostIds: { isEmpty: true } } : {}),
      ...(sinceDate ? { createdAt: { gte: sinceDate } } : {}),
      ...(url ? { url } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: take * 3,
    include: { player: { select: { slug: true } }, festival: { select: { slug: true } } },
  });
  const ranked = [...rows].sort((a, b) =>
    a.usedInPostIds.length - b.usedInPostIds.length ||
    (b.width ?? 0) - (a.width ?? 0) ||
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(ranked.slice(0, take).map(({ player: p, festival: f, ...m }) => ({
    ...m, usedCount: m.usedInPostIds.length, playerSlug: p?.slug ?? null, festivalSlug: f?.slug ?? null,
  })));
}));

// POST /agent/media { url, playerSlug?, festivalSlug?, ... } — upsert by url: a known url updates its row and merges tags.
router.post("/media", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const m = parseFields(body, MEDIA_FIELDS, ["url", "kind"]);
  if ("error" in m) {
    sendError(res, 400, "invalid_body", m.error);
    return;
  }
  if (!m.data.url) {
    sendError(res, 400, "invalid_body", "url is required");
    return;
  }
  const refs = await resolveMediaRefs(body, res);
  if (!refs) return;
  const existing = await prisma.mediaAsset.findUnique({ where: { url: m.data.url as string }, select: { id: true, tags: true } });
  const asset = existing
    ? await prisma.mediaAsset.update({
        where: { id: existing.id },
        data: { ...m.data, ...refs, tags: [...new Set([...existing.tags, ...((m.data.tags as string[] | undefined) ?? [])])] },
        select: { id: true, url: true },
      })
    : await prisma.mediaAsset.create({
        data: { ...(m.data as { url: string }), playerId: refs.playerId ?? null, festivalId: refs.festivalId ?? null },
        select: { id: true, url: true },
      });
  res.status(existing ? 200 : 201).json({ ...asset, existed: !!existing });
}));

// PATCH /agent/media/:id { width?, height?, tags?, credit?, sourceUrl?, playerSlug?, festivalSlug? } — tags replace.
router.patch("/media/:id", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const m = parseFields(body, PATCH_FIELDS);
  if ("error" in m) {
    sendError(res, 400, "invalid_body", m.error);
    return;
  }
  const id = req.params.id as string;
  const existing = await prisma.mediaAsset.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    sendError(res, 404, "not_found", "Media asset not found");
    return;
  }
  const refs = await resolveMediaRefs(body, res);
  if (!refs) return;
  const asset = await prisma.mediaAsset.update({
    where: { id },
    data: { ...m.data, ...refs },
    include: { player: { select: { slug: true } }, festival: { select: { slug: true } } },
  });
  const { player: p, festival: f, ...rest } = asset;
  res.json({ ...rest, usedCount: rest.usedInPostIds.length, playerSlug: p?.slug ?? null, festivalSlug: f?.slug ?? null });
}));

export default router;
