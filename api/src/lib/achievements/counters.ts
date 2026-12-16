// api/src/lib/achievements/counters.ts — counts recomputed from the DB (backfill and recount.ts share them).
import type { Tx } from "../points/ledger";
import { COMMENT_REACTIONS } from "../comments/reactions";
import { RECRUIT_DAYS, insiderSteps } from "./evaluate";

const LIKE = COMMENT_REACTIONS[0]; // ❤️

/**
 * Distinct users with ❤️ on the author's VISIBLE comments, the author excluded (Comment(userId) + CommentReaction PK).
 * Only likers whose account is 7+ days old and not banned count (owner: fresh sign-ups must not farm it).
 */
export async function countSoul(tx: Tx, userId: string): Promise<number> {
  const r = await tx.$queryRaw<{ n: number }[]>`
    SELECT count(DISTINCT r."userId")::int AS "n" FROM "CommentReaction" r JOIN "Comment" c ON c."id" = r."commentId"
    JOIN "User" u ON u."id" = r."userId"
    WHERE c."userId" = ${userId} AND c."status" = 'VISIBLE' AND r."emoji" = ${LIKE} AND r."userId" <> ${userId}
      AND u."bannedAt" IS NULL AND u."createdAt" <= now() - interval '7 days'`;
  return r[0]?.n ?? 0;
}

/** Invited friends, not banned, with ≥ RECRUIT_DAYS check-in days (User(referredById) + PointsEntry(userId, createdAt)). */
export async function countRecruits(tx: Tx, userId: string): Promise<number> {
  const r = await tx.$queryRaw<{ n: number }[]>`
    SELECT count(*)::int AS "n" FROM "User" f
    WHERE f."referredById" = ${userId} AND f."bannedAt" IS NULL
      AND (SELECT count(*) FROM "PointsEntry" e WHERE e."userId" = f."id" AND e."reason" = 'CHECKIN') >= ${RECRUIT_DAYS}`;
  return r[0]?.n ?? 0;
}

/** «Микс-игрок»: quizzes passed 10/10 — one QUIZ ledger entry per user and game (lib/learn/quiz-keys.ts). */
export const countMixPlayer = (tx: Tx, userId: string) => tx.pointsEntry.count({ where: { userId, reason: "QUIZ" } });

export const countFan = (tx: Tx, userId: string) => tx.subscription.count({ where: { userId, playerId: { not: null } } });

export const countBughunter = (tx: Tx, userId: string) =>
  tx.feedback.count({ where: { userId, kind: { in: ["BUG", "DATA"] }, status: "DONE" } });

export async function countInsider(tx: Tx, userId: string): Promise<number> {
  const u = await tx.user.findUnique({ where: { id: userId }, select: { avatarUrl: true, nickname: true, telegramId: true } });
  return u ? insiderSteps(u) : 0;
}
