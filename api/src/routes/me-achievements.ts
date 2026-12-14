// api/src/routes/me-achievements.ts — mounted inside routes/me.ts, behind its requireAuth:
//   GET  /me/achievements         — my rows; the first read counts the user's achievements from the DB (lib/achievements/backfill.ts).
//   GET  /me/achievements/unseen  — tiers reached but not announced yet (toasts / the full-screen moment on the site).
//   POST /me/achievements/seen    — the site showed these: seenTier goes up.
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { ensureAchievements } from "../lib/achievements/backfill";
import { achievementByKey } from "../lib/achievements/catalog";
import { achievementDto, myRowDto } from "../lib/achievements/dto";
import { earnedIn, medalOf, pickShowcase } from "../lib/achievements/medal";
import { sendError } from "../lib/httpError";
import { seenAchievementsBodySchema } from "../contracts/achievements";
import { shownProgress } from "../lib/achievements/evaluate";
import { nextGoal, noticeLevel, pointsBetween } from "../lib/achievements/notice";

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

/** At most this many notices per poll: a long absence folds the rest into «ещё N» on the site anyway. */
const UNSEEN_MAX = 20;

// GET /me/achievements/unseen — tiers reached but not announced yet (seenTier < tier), oldest first. Polled by the site
// (every minute and after actions), so: one indexed read, no backfill (an uncounted user has no rows yet).
router.get("/achievements/unseen", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { res.json({ items: [] }); return; }
  const userId = req.userId!;
  const rows = await prisma.userAchievement.findMany({
    where: { userId, tier: { gt: 0 } },
    select: { key: true, progress: true, current: true, tier: true, seenTier: true, tierAt: true },
  });
  const now = new Date();
  const fresh = rows
    .flatMap((r) => {
      const a = achievementByKey(r.key);
      return a && r.tier > r.seenTier ? [{ r, a }] : [];
    })
    .sort((x, y) => (x.r.tierAt?.getTime() ?? 0) - (y.r.tierAt?.getTime() ?? 0))
    .slice(0, UNSEEN_MAX);
  const items = await Promise.all(fresh.map(async ({ r, a }) => {
    const level = noticeLevel(a, r.tier);
    const holders = level === "moment" && a.rarity === "special"
      ? await prisma.userAchievement.count({ where: { key: a.key, tier: { gte: 1 }, user: { bannedAt: null } } })
      : null;
    const tier = a.tiers[r.tier - 1];
    return {
      key: a.key, tier: r.tier, fromTier: r.seenTier, medal: medalOf(a, r.tier), level,
      points: pointsBetween(a, r.seenTier, r.tier), done: tier.done, doneEn: tier.doneEn,
      next: nextGoal(a, r.tier, shownProgress(a.key, r, now)), holders,
      tierAt: r.tierAt?.toISOString() ?? null, achievement: achievementDto(a, true),
    };
  }));
  res.json({ items });
}));

// POST /me/achievements/seen {items: [{key, tier}]} — the site showed these. seenTier only goes up and never above the
// tier actually reached, so a forged body can't hide a future notice or mark one that doesn't exist.
router.post("/achievements/seen", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { res.json({ ok: true }); return; }
  const body = seenAchievementsBodySchema.safeParse(req.body);
  if (!body.success) { sendError(res, 400, "invalid_body", "items: 1–50 of {key, tier}"); return; }
  const userId = req.userId!;
  for (const { key, tier } of body.data.items) {
    await prisma.userAchievement.updateMany({
      where: { userId, key, tier: { gte: tier }, seenTier: { lt: tier } },
      data: { seenTier: tier },
    });
  }
  res.json({ ok: true });
}));

export default router;
