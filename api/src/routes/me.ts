// api/src/routes/me.ts — the signed-in user's points: balance, daily check-in, own stakes.
import express, { Router } from "express";
import { randomUUID } from "crypto";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, type AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { z } from "zod";
import { applyPoints, grantSignupBonus } from "../lib/points/ledger";
import { verifyQuiz } from "../lib/learn/quiz";
import { quizGameSchema, quizRunAnswerSchema } from "../contracts/learn";
import { QUIZ_GAMES } from "../lib/learn/quiz-games";
import { gameOfQuizKey, quizKey } from "../lib/learn/quiz-keys";
import { checkin, checkinKey } from "../lib/points/checkin";
import { creditReferrer, lockUsers, lockWithInviter } from "../lib/points/referral";
import { onQuizPassed } from "../lib/achievements/on-daily";
import { recount } from "../lib/achievements/recount";
import { effectiveStatus } from "../lib/points/market";
import { Prisma } from "../generated/prisma/client";
import { checkNickname, nicknameChangeAvailableAt, nicknameKey } from "../lib/profile/nickname";
import { USER_FACE, publicUser } from "../lib/profile/public-user";
import { deleteKey, ownKeyOf, s3Configured, uploadBuffer } from "../lib/s3";
import { createRateLimiter } from "../lib/feedback";
import { AVATAR_MAX_BYTES, AVATAR_MAX_PIXELS, AvatarError, normalizeAvatar, sniffImage } from "../lib/profile/avatar";
import meActivityRouter from "./me-activity";
import meSubscriptionsRouter from "./me-subscriptions";
import meAccountsRouter from "./me-accounts";
import meNotificationsRouter from "./me-notifications";
import meShopRouter from "./me-shop";
import meAchievementsRouter from "./me-achievements";
import meQuestsRouter from "./me-quests";
import { ensureAchievements } from "../lib/achievements/backfill";

const router = Router();
router.use(requireAuth);
// history, predictions, referrals, referrer, counts; the «Подписки» tab; linked accounts; notifications; shop; achievements; quests — behind the same requireAuth (one resolveUser per request)
router.use(meActivityRouter);
router.use(meSubscriptionsRouter);
router.use(meAccountsRouter);
router.use(meNotificationsRouter);
router.use(meShopRouter);
router.use(meAchievementsRouter);
router.use(meQuestsRouter);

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
  // the header chip calls this on every visit: count the user's achievements once, in the background (one PK read
  // for a user already counted — lib/achievements/backfill.ts)
  if (!req.userBanned) void ensureAchievements(userId).catch((e) => console.error("[achievements] backfill failed:", e));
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

export const QUIZ_POINTS = 10;
const quizBody = z.object({
  game: quizGameSchema.default("holdem"),
  answers: z.array(z.object({ id: z.string().max(20), answer: quizRunAnswerSchema })).max(20),
});

// POST /me/quiz {game?, answers} — rebuilds each deal of the game (no game → hold'em) from its id and grades the
// answers (verifyQuiz); +10 once per user and game for the first 10/10 (key: lib/learn/quiz-keys.ts)
router.post("/quiz", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) {
    sendError(res, 403, "banned", "Banned users cannot earn points");
    return;
  }
  const parsed = quizBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "{game?: holdem | omaha | short-deck | razz | stud | omaha-hi-lo, answers: [{id, answer | [step answers]}]}");
    return;
  }
  const userId = req.userId!;
  const { game, answers } = parsed.data;
  const perfect = verifyQuiz(answers, game);
  const key = quizKey(game, userId);
  const result = await prisma.$transaction(async (tx) => {
    await lockWithInviter(tx, userId);
    await grantSignupBonus(tx, userId);
    const awarded = perfect
      ? await applyPoints(tx, { userId, delta: QUIZ_POINTS, reason: "QUIZ", key })
      : false;
    if (awarded) await creditReferrer(tx, { friendId: userId, earned: QUIZ_POINTS, source: "QUIZ", sourceKey: key });
    if (perfect) await onQuizPassed(tx, { userId, game, now: new Date() });
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { points: true } });
    return { perfect, awarded, points: u.points };
  });
  res.json(result);
}));

// GET /me/quizzes — the games whose quiz the user has passed 10/10 (their +10 QUIZ entries in the ledger)
router.get("/quizzes", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const rows = await prisma.pointsEntry.findMany({ where: { userId, reason: "QUIZ" }, select: { key: true } });
  const passed = new Set(rows.map((r) => gameOfQuizKey(r.key, userId)));
  res.json({ passed: QUIZ_GAMES.filter((g) => passed.has(g)) });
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

const PROFILE_SELECT = { ...USER_FACE, nicknameChangedAt: true, email: true, createdAt: true } as const;
type ProfileRow = Prisma.UserGetPayload<{ select: typeof PROFILE_SELECT }>;

function profileDto(u: ProfileRow, now: Date) {
  return {
    nickname: u.nickname,
    ...publicUser(u),
    hasCustomAvatar: u.avatarUrl !== null,
    email: u.email,
    memberSince: u.createdAt.toISOString(),
    nicknameChangeAvailableAt: nicknameChangeAvailableAt(u.nicknameChangedAt, now)?.toISOString() ?? null,
  };
}

// GET /me/profile — own nickname, public name/picture, when the nickname can change next
router.get("/profile", asyncHandler(async (req: AuthRequest, res) => {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: req.userId! }, select: PROFILE_SELECT });
  res.json(profileDto(u, new Date()));
}));

const nicknameBody = z.object({ nickname: z.string().max(100) });

// PATCH /me/profile {nickname} — first set free, then once per 30 days; same value = no-op;
// the same key (only case/separators differ: «pokerfox» → «Poker.Fox») is allowed any time and keeps the cooldown
router.patch("/profile", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) {
    sendError(res, 403, "banned", "Banned users cannot change their profile");
    return;
  }
  const parsed = nicknameBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "nickname: string");
    return;
  }
  const check = checkNickname(parsed.data.nickname);
  if (!check.ok) {
    sendError(res, 400, check.error, "Invalid nickname");
    return;
  }
  const now = new Date();
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId! }, select: PROFILE_SELECT });
  if (me.nickname === check.nickname) {
    res.json(profileDto(me, now));
    return;
  }
  if (me.nickname !== null && nicknameKey(me.nickname) === check.key) {
    const u = await prisma.$transaction(async (tx) => {
      await lockUsers(tx, [req.userId!]);
      const row = await tx.user.update({ where: { id: req.userId! }, data: { nickname: check.nickname, nicknameKey: check.key }, select: PROFILE_SELECT });
      await recount(tx, "insider", req.userId!); // «Свой человек»
      return row;
    });
    res.json(profileDto(u, now));
    return;
  }
  const opensAt = nicknameChangeAvailableAt(me.nicknameChangedAt, now);
  if (opensAt) {
    sendError(res, 429, "nickname_cooldown", `Next change after ${opensAt.toISOString()}`);
    return;
  }
  try {
    const u = await prisma.$transaction(async (tx) => {
      await lockUsers(tx, [req.userId!]);
      // conditional write: a concurrent change moves nicknameChangedAt, so only one of two racing requests matches
      const { count } = await tx.user.updateMany({
        where: { id: req.userId!, nicknameChangedAt: me.nicknameChangedAt },
        data: { nickname: check.nickname, nicknameKey: check.key, nicknameChangedAt: now },
      });
      if (count === 0) return null;
      await recount(tx, "insider", req.userId!); // «Свой человек»
      return tx.user.findUniqueOrThrow({ where: { id: req.userId! }, select: PROFILE_SELECT });
    });
    if (!u) {
      sendError(res, 429, "nickname_cooldown", "Nickname was just changed");
      return;
    }
    res.json(profileDto(u, now));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      sendError(res, 409, "nickname_taken", "Nickname is taken");
      return;
    }
    throw e;
  }
}));

/** Avatar changes per user: 10 an hour (each one is a new file on the CDN). */
export const avatarLimiter = createRateLimiter({ limit: 10, windowMs: 60 * 60_000 });

// PUT /me/avatar — raw image body (WebP/PNG/JPEG ≤ 1 MB); re-encoded to a 512² WebP and stored on our CDN
router.put(
  "/avatar",
  express.raw({ type: ["image/webp", "image/png", "image/jpeg"], limit: AVATAR_MAX_BYTES }),
  asyncHandler(async (req: AuthRequest, res) => {
    if (req.userBanned) {
      sendError(res, 403, "banned", "Banned users cannot change their profile");
      return;
    }
    if (!s3Configured()) {
      sendError(res, 503, "uploads_off", "Uploads are not configured");
      return;
    }
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!sniffImage(body)) {
      sendError(res, 400, "bad_image", "Send a WebP, PNG or JPEG");
      return;
    }
    if (avatarLimiter.blocked(req.userId!)) {
      sendError(res, 429, "rate_limited", "Too many avatar changes — try again later");
      return;
    }
    avatarLimiter.hit(req.userId!); // every decode counts, a failing one too (sharp work on the libuv pool)
    let img;
    try {
      img = await normalizeAvatar(body); // what is stored is always our 512² WebP, never the uploaded bytes
    } catch (e) {
      if (!(e instanceof AvatarError)) throw e;
      if (e.code === "image_too_large") sendError(res, 400, "image_too_large", `At most ${AVATAR_MAX_PIXELS} pixels`);
      else sendError(res, 400, "bad_image", "Send a WebP, PNG or JPEG");
      return;
    }
    // a new key every time (the CDN caches by URL); the replaced file is deleted once the new one is saved
    const key = `avatars/${req.userId}/${randomUUID()}.${img.ext}`;
    const url = await uploadBuffer(img.body, key, img.type);
    let u;
    let replaced: string | null | undefined;
    try {
      u = await prisma.$transaction(async (tx) => {
        await lockUsers(tx, [req.userId!]);
        // read under the lock: with two racing uploads each deletes exactly the file it replaced
        replaced = (await tx.user.findUnique({ where: { id: req.userId! }, select: { avatarUrl: true } }))?.avatarUrl;
        const row = await tx.user.update({ where: { id: req.userId! }, data: { avatarUrl: url }, select: PROFILE_SELECT });
        await recount(tx, "insider", req.userId!); // «Свой человек»
        return row;
      });
    } catch (e) {
      void deleteKey(key); // not saved: the new file would be an orphan on the CDN (the previous avatar stays)
      throw e;
    }
    const old = ownKeyOf(replaced, `avatars/${req.userId}/`);
    if (old) void deleteKey(old);
    res.json(profileDto(u, new Date()));
  }),
);

// DELETE /me/avatar — back to the Google picture; our uploaded file is deleted from the CDN
router.delete("/avatar", asyncHandler(async (req: AuthRequest, res) => {
  let replaced: string | null | undefined;
  const u = await prisma.$transaction(async (tx) => {
    await lockUsers(tx, [req.userId!]);
    replaced = (await tx.user.findUnique({ where: { id: req.userId! }, select: { avatarUrl: true } }))?.avatarUrl;
    return tx.user.update({ where: { id: req.userId! }, data: { avatarUrl: null }, select: PROFILE_SELECT });
  });
  const old = ownKeyOf(replaced, `avatars/${req.userId}/`);
  if (old) void deleteKey(old);
  res.json(profileDto(u, new Date()));
}));

export default router;
