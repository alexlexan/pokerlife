// api/src/routes/subscriptions.ts — follow a player, a media source or a stream channel without a player; the bell.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { recount } from "../lib/achievements/recount";
import { lockUsers } from "../lib/points/referral";

const router = Router();

type Target = { playerId: string } | { mediaSourceId: string } | { streamId: string };
const TARGET_KEYS = ["playerId", "mediaSourceId", "streamId"] as const;

/** Exactly one of playerId | mediaSourceId | streamId, a non-empty string; null for anything else. */
function parseTarget(body: unknown): Target | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const given = TARGET_KEYS.filter((k) => b[k] !== undefined);
  if (given.length !== 1) return null;
  const key = given[0];
  const value = b[key];
  if (typeof value !== "string" || value.length === 0) return null;
  return { [key]: value } as Target;
}

// GET /subscriptions — list current user's subscriptions (every column: streamId, notify, createdAt included)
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

// POST /subscriptions { playerId } | { mediaSourceId } | { streamId } — subscribe to exactly one target
router.post("/", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const target = parseTarget(req.body);
  if (!target) {
    sendError(res, 400, "invalid_body", "exactly one of playerId, mediaSourceId or streamId (a non-empty string) required");
    return;
  }

  if ("streamId" in target) {
    const stream = await prisma.stream.findUnique({ where: { id: target.streamId }, select: { id: true, playerId: true, active: true } });
    if (!stream || !stream.active) {
      sendError(res, 404, "not_found", "Stream not found");
      return;
    }
    // a player's channel is followed through the player (one card, one bell)
    if (stream.playerId) {
      sendError(res, 400, "use_player", "This channel belongs to a player: subscribe to the player");
      return;
    }
  } else {
    const exists = "playerId" in target
      ? await prisma.player.findUnique({ where: { id: target.playerId }, select: { id: true } })
      : await prisma.mediaSource.findUnique({ where: { id: target.mediaSourceId }, select: { id: true } });
    if (!exists) {
      sendError(res, 404, "not_found", "playerId" in target ? "Player not found" : "Media source not found");
      return;
    }
  }

  const data = { userId: req.userId!, ...target };
  const sub = "playerId" in target
    ? await prisma.$transaction(async (tx) => {
      // lock the follower first (the insert's KEY SHARE on it, then the recount's FOR UPDATE, would deadlock two
      // parallel follows of one user), then «Фанат» counts the new subscription
      await lockUsers(tx, [req.userId!]);
      const created = await tx.subscription.create({ data });
      await recount(tx, "fan", req.userId!);
      return created;
    })
    : await prisma.subscription.create({ data });
  res.status(201).json(sub);
}));

const notifyBody = z.object({ notify: z.boolean() });

// PATCH /subscriptions/:id { notify } — the bell of one of my subscriptions
router.patch("/:id", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const parsed = notifyBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "notify: boolean");
    return;
  }
  const id = req.params.id as string;
  const { notify } = parsed.data;
  // userId in the filter: someone else's subscription reads as missing
  const { count } = await prisma.subscription.updateMany({ where: { id, userId: req.userId! }, data: { notify } });
  if (!count) {
    sendError(res, 404, "not_found", "Subscription not found");
    return;
  }
  res.json({ id, notify });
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
