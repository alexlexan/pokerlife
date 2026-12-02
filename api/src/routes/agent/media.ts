// api/src/routes/agent/media.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parseFields, oneOf } from "../../lib/fields";
import { sendError } from "../../lib/httpError";

const router = Router();

const MEDIA_FIELDS = {
  url: "mediaUrl", sourceUrl: "string", credit: "string", kind: oneOf(["PHOTO", "GENERATED"] as const),
  tags: "strings", width: "int", height: "int", usedInPostIds: "strings",
} as const;

// GET /agent/media?player=slug&festival=slug&tag=x&limit=20
router.get("/media", asyncHandler(async (req, res) => {
  const { player, festival, tag } = req.query as Record<string, string | undefined>;
  const take = Math.max(1, Math.min(parseInt(String(req.query.limit ?? "20"), 10) || 20, 100));
  const items = await prisma.mediaAsset.findMany({
    where: {
      ...(player ? { player: { slug: player } } : {}),
      ...(festival ? { festival: { slug: festival } } : {}),
      ...(tag ? { tags: { has: tag } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    include: { player: { select: { slug: true } }, festival: { select: { slug: true } } },
  });
  res.json(items.map(({ player: p, festival: f, ...m }) => ({ ...m, playerSlug: p?.slug ?? null, festivalSlug: f?.slug ?? null })));
}));

// POST /agent/media { url, playerSlug?, festivalSlug?, ... }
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
  const player = typeof body.playerSlug === "string" ? await prisma.player.findUnique({ where: { slug: body.playerSlug }, select: { id: true } }) : null;
  const festival = typeof body.festivalSlug === "string" ? await prisma.festival.findUnique({ where: { slug: body.festivalSlug }, select: { id: true } }) : null;
  if (typeof body.playerSlug === "string" && !player) {
    sendError(res, 400, "unknown_ref", `unknown player:${body.playerSlug}`);
    return;
  }
  if (typeof body.festivalSlug === "string" && !festival) {
    sendError(res, 400, "unknown_ref", `unknown festival:${body.festivalSlug}`);
    return;
  }
  const asset = await prisma.mediaAsset.create({
    data: { ...(m.data as { url: string }), playerId: player?.id ?? null, festivalId: festival?.id ?? null },
    select: { id: true, url: true },
  });
  res.status(201).json(asset);
}));

export default router;
