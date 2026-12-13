// api/src/routes/me-achievements.ts — GET /me/achievements. Mounted inside routes/me.ts, behind its requireAuth.
// The first read counts the user's achievements from the DB (lib/achievements/backfill.ts).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { ensureAchievements } from "../lib/achievements/backfill";
import { achievementByKey } from "../lib/achievements/catalog";
import { achievementDto, myRowDto } from "../lib/achievements/dto";
import { earnedIn, pickShowcase } from "../lib/achievements/medal";

const router = Router();

router.get("/achievements", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  if (!req.userBanned) await ensureAchievements(userId);
  const [rows, user] = await Promise.all([
    prisma.userAchievement.findMany({
      where: { userId },
      select: { key: true, progress: true, current: true, tier: true, tierAt: true, takenAt: true, markDay: true, markCount: true },
    }),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true } }),
  ]);
  // a key no longer in the catalog is dropped
  const known = rows.flatMap((r) => {
    const a = achievementByKey(r.key);
    return a ? [{ r, a }] : [];
  });
  const now = new Date();
  res.json({
    items: known.map(({ r, a }) => myRowDto(a, r, now)),
    revealed: known.filter(({ r, a }) => a.secret && r.tier > 0).map(({ a }) => achievementDto(a, true)),
    showcase: pickShowcase(known.map(({ r }) => r)),
    earned: known.reduce((s, { r, a }) => s + earnedIn(a, r.tier), 0),
    registeredAt: user.createdAt.toISOString(),
  });
}));

export default router;
