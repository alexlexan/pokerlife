// api/src/routes/me-quests.ts — opt-in quests. Mounted inside routes/me.ts, behind its requireAuth.
// GET /me/quests (the site marks only these) · POST /me/quests/:key/take | drop · POST /me/quests/marks.
import { Router, type Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import type { AuthRequest } from "../middleware/auth";
import { clientIp, createRateLimiter } from "../lib/feedback";
import { questMarksBodySchema } from "../contracts/quests";
import { ensureAchievements } from "../lib/achievements/backfill";
import { QUEST_KEYS, achievementByKey } from "../lib/achievements/catalog";
import { marksToday, myRowDto } from "../lib/achievements/dto";
import { applyMarks } from "../lib/quests/marks";
import { DAILY_CAP, DWELL_SEC, isQuestKey, questTarget } from "../lib/quests/rules";
import { setQuestTaken } from "../lib/quests/take";

const router = Router();

/** Mark batches per user: 20 a minute (the site flushes every 20 s at most, plus one right after a mark). */
export const marksLimiter = createRateLimiter({ limit: 20, windowMs: 60_000 });
/** Mark batches per IP: a sanity ceiling against many accounts from one address (a shared NAT still fits ~15 busy
 *  users flushing at the top rate). The real limits are per user: the rate above, the pace, the daily caps. */
export const marksIpLimiter = createRateLimiter({ limit: 300, windowMs: 60_000 });
/** «Взять» / «Отказаться» per user: 30 an hour. */
export const toggleLimiter = createRateLimiter({ limit: 30, windowMs: 60 * 60_000 });

const limited = (limiter: typeof marksLimiter, userId: string, res: Response): boolean => {
  if (limiter.blocked(userId)) {
    sendError(res, 429, "rate_limited", "Too many requests — try again later");
    return true;
  }
  limiter.hit(userId);
  return false;
};

// GET /me/quests — {taken: [{key, progress, tier, target, today, dailyCap, dwellSec}]}
router.get("/quests", asyncHandler(async (req: AuthRequest, res) => {
  const rows = await prisma.userAchievement.findMany({
    where: { userId: req.userId!, key: { in: [...QUEST_KEYS] }, takenAt: { not: null } },
    select: { key: true, progress: true, tier: true, markDay: true, markCount: true },
  });
  const now = new Date();
  res.json({
    taken: rows.flatMap((r) => {
      const a = achievementByKey(r.key);
      return a && isQuestKey(r.key)
        ? [{
            key: r.key, progress: r.progress, tier: r.tier, target: questTarget(a, r.tier),
            today: marksToday(r, now), dailyCap: DAILY_CAP[r.key], dwellSec: DWELL_SEC[r.key],
          }]
        : [];
    }),
  });
}));

// POST /me/quests/marks {items: [{key, ref}]} — 1..20 marks; every result status is final except too_fast (resend
// later). Any other field (a user id, …) is stripped by the schema: the user is the token's.
router.post("/quests/marks", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { sendError(res, 403, "banned", "Banned users don't earn points"); return; }
  if (limited(marksLimiter, req.userId!, res)) return;
  if (limited(marksIpLimiter, clientIp(req.headers, req.socket.remoteAddress), res)) return;
  const body = questMarksBodySchema.safeParse(req.body);
  if (!body.success) { sendError(res, 400, "invalid_body", "items: 1–20 of {key, ref}"); return; }
  res.json({ results: await applyMarks(req.userId!, body.data.items) });
}));

const toggle = (taken: boolean) => asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const key = req.params.key as string;
  // not a quest: answer at once, without a slot of the limiter or the 5a backfill
  if (!isQuestKey(key)) { sendError(res, 404, "unknown_quest", "Not a quest"); return; }
  if (req.userBanned) { sendError(res, 403, "banned", "Banned users don't earn points"); return; }
  if (limited(toggleLimiter, userId, res)) return;
  await ensureAchievements(userId); // marks need a counted user (5a lock rule)
  const r = await setQuestTaken(userId, key, taken);
  if ("error" in r) {
    if (r.error === "unknown_quest") sendError(res, 404, "unknown_quest", "Not a quest");
    else if (r.error === "finished") sendError(res, 409, "finished", "Every tier is reached");
    else sendError(res, 403, "banned", "Banned users don't earn points");
    return;
  }
  res.json({ item: myRowDto(achievementByKey(r.row.key)!, r.row, new Date()) });
});

router.post("/quests/:key/take", toggle(true));
router.post("/quests/:key/drop", toggle(false));

export default router;
