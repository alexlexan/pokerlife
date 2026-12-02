import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";

const router = Router();

// GET /subscriptions — list current user's subscriptions
router.get("/", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const subs = await prisma.subscription.findMany({
    where: { userId: req.userId! },
    include: {
      player: { select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true } },
      mediaSource: { select: { id: true, slug: true, name: true, avatarUrl: true } },
    },
  });
  res.json(subs);
}));

// POST /subscriptions { playerId } | { mediaSourceId } — subscribe to exactly one player or media source
router.post("/", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const body = (req.body ?? {}) as { playerId?: unknown; mediaSourceId?: unknown };
  const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0;
  const { playerId, mediaSourceId } = body;
  if (isId(playerId) === isId(mediaSourceId) || (playerId !== undefined && !isId(playerId)) || (mediaSourceId !== undefined && !isId(mediaSourceId))) {
    sendError(res, 400, "invalid_body", "exactly one of playerId or mediaSourceId (a non-empty string) required");
    return;
  }

  const exists = isId(playerId)
    ? await prisma.player.findUnique({ where: { id: playerId }, select: { id: true } })
    : await prisma.mediaSource.findUnique({ where: { id: mediaSourceId as string }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", isId(playerId) ? "Player not found" : "Media source not found");
    return;
  }

  const sub = await prisma.subscription.create({
    data: { userId: req.userId!, ...(isId(playerId) ? { playerId } : { mediaSourceId: mediaSourceId as string }) },
  });
  res.status(201).json(sub);
}));

// DELETE /subscriptions/:id — remove subscription
router.delete("/:id", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const sub = await prisma.subscription.findFirst({
    where: { id: req.params.id as string, userId: req.userId! },
  });

  if (!sub) {
    sendError(res, 404, "not_found", "Subscription not found");
    return;
  }

  await prisma.subscription.delete({ where: { id: sub.id } });
  res.json({ deleted: true });
}));

export default router;
