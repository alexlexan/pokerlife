// api/src/routes/points.ts — GET /points/leaderboard: top 50 by total balance (no seasons).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { USER_FACE, publicUser } from "../lib/profile/public-user";

const router = Router();

router.get("/leaderboard", asyncHandler(async (_req, res) => {
  const users = await prisma.user.findMany({
    where: { points: { gt: 0 }, bannedAt: null, stakes: { some: {} } }, // only people who made a prediction
    orderBy: [{ points: "desc" }, { createdAt: "asc" }],
    take: 50,
    select: { ...USER_FACE, points: true },
  });
  res.json({ leaders: users.map((u, i) => ({ rank: i + 1, ...publicUser(u), points: u.points })) });
}));

export default router;
