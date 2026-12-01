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

// POST /subscriptions — create subscription
router.post("/", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const { playerId, mediaSourceId } = req.body as { playerId?: string; mediaSourceId?: string };

  if (!playerId && !mediaSourceId) {
    sendError(res, 400, "invalid_body", "playerId or mediaSourceId required");
    return;
  }

  const sub = await prisma.subscription.create({
    data: {
      userId: req.userId!,
      ...(playerId ? { playerId } : {}),
      ...(mediaSourceId ? { mediaSourceId } : {}),
    },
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
