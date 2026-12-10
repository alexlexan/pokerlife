// api/src/routes/me.ts — the signed-in user's points: balance, daily check-in, own stakes.
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, type AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { grantSignupBonus } from "../lib/points/ledger";
import { checkin, checkinKey } from "../lib/points/checkin";
import { effectiveStatus } from "../lib/points/market";

const router = Router();
router.use(requireAuth);

// GET /me/points — {points, inStakes, rank, checkinAvailable}; grants the signup bonus on first call
router.get("/points", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const now = new Date();
  const points = await prisma.$transaction(async (tx) => {
    await grantSignupBonus(tx, userId);
    return (await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { points: true } })).points;
  });
  const [open, above, today, mine] = await Promise.all([
    prisma.stake.aggregate({ where: { userId, payout: null }, _sum: { amount: true } }),
    // same filter as /points/leaderboard: only people with a prediction are ranked
    prisma.user.count({ where: { points: { gt: points }, bannedAt: null, stakes: { some: {} } } }),
    prisma.pointsEntry.findUnique({ where: { key: checkinKey(userId, now) }, select: { id: true } }),
    prisma.stake.count({ where: { userId } }),
  ]);
  res.json({ points, inStakes: open._sum.amount ?? 0, rank: points > 0 && mine > 0 && !req.userBanned ? above + 1 : null, checkinAvailable: !today && !req.userBanned });
}));

// POST /me/checkin — +10 once per UTC day
router.post("/checkin", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) {
    sendError(res, 403, "banned", "Banned users cannot check in");
    return;
  }
  res.json(await checkin(req.userId!, new Date()));
}));

// GET /me/stakes?market=<slug> — own stakes, newest first (50)
router.get("/stakes", asyncHandler(async (req: AuthRequest, res) => {
  const market = typeof req.query.market === "string" && req.query.market ? req.query.market : undefined;
  const now = new Date();
  const rows = await prisma.stake.findMany({
    where: { userId: req.userId!, ...(market ? { market: { slug: market } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: {
      id: true, amount: true, payout: true, createdAt: true,
      outcome: { select: { id: true, label: true, labelEn: true } },
      market: { select: { slug: true, question: true, questionEn: true, status: true, closesAt: true } },
    },
  });
  res.json({
    stakes: rows.map((s) => ({
      ...s,
      createdAt: s.createdAt.toISOString(),
      market: { ...s.market, status: effectiveStatus(s.market, now), closesAt: s.market.closesAt.toISOString() },
    })),
  });
}));

export default router;
