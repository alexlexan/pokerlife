// api/src/lib/achievements/backfill.ts — counts all achievements of ONE user from the DB the first time they are read
// (GET /me/achievements, and in the background GET /me/points). No full-table backfill: each user is counted once.
// Triggers skip users not counted yet; this sees the same data, so nothing is lost or counted twice (both lock the user row).
import { prisma } from "../prisma";
import { ACHIEVEMENTS } from "./catalog";
import { anniversaryReached, FIRST_USERS, insiderSteps } from "./evaluate";
import { checkinHistoryUpdates, predictionUpdates, type Pools } from "./history";
import { countBughunter, countFan, countMixPlayer, countRecruits, countSoul } from "./counters";
import { quizKey } from "../learn/quiz-keys";
import { applyUpdates, loadRows } from "./progress";
import type { Update } from "./rows";

const COUNTED = ["OPEN", "CLOSED", "RESOLVED"] as const;

type Locked = {
  achievementsAt: Date | null; bannedAt: Date | null; createdAt: Date;
  avatarUrl: string | null; nickname: string | null; telegramId: string | null;
};

/** true = counted now; false = already counted, unknown or banned. */
export async function ensureAchievements(userId: string, now = new Date()): Promise<boolean> {
  const pre = await prisma.user.findUnique({ where: { id: userId }, select: { achievementsAt: true } });
  if (!pre || pre.achievementsAt) return false;
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<Locked[]>`
      SELECT "achievementsAt", "bannedAt", "createdAt", "avatarUrl", "nickname", "telegramId" FROM "User" WHERE "id" = ${userId} FOR UPDATE`;
    const u = locked[0];
    if (!u || u.achievementsAt || u.bannedAt) return false;

    const earlier = await tx.$queryRaw<{ n: number }[]>`
      SELECT count(*)::int AS "n" FROM (SELECT 1 FROM "User" WHERE "createdAt" < ${u.createdAt} LIMIT ${FIRST_USERS}) t`;
    const stakes = await tx.stake.findMany({
      where: { userId },
      select: { marketId: true, outcomeId: true, amount: true, createdAt: true, market: { select: { status: true, winnerId: true, resolvedAt: true, festivalId: true } } },
    });
    const resolved = [...new Set(stakes.filter((s) => s.market.status === "RESOLVED").map((s) => s.marketId))];
    const festivals = [...new Set(stakes.map((s) => s.market.festivalId).filter((x): x is string => !!x))];
    const outcomes = resolved.length
      ? await tx.marketOutcome.findMany({ where: { marketId: { in: resolved } }, select: { marketId: true, id: true, pool: true } })
      : [];
    const totals = festivals.length
      ? await tx.market.groupBy({ by: ["festivalId"], where: { festivalId: { in: festivals }, status: { in: [...COUNTED] } }, _count: { _all: true } })
      : [];
    const checkins = await tx.pointsEntry.findMany({ where: { userId, reason: "CHECKIN" }, select: { key: true, createdAt: true } });
    const quiz = await tx.pointsEntry.findUnique({ where: { key: quizKey("holdem", userId) }, select: { id: true } });
    const comment = await tx.comment.findFirst({ where: { userId, status: "VISIBLE" }, select: { id: true } });
    const quizzes = await countMixPlayer(tx, userId);
    const soul = await countSoul(tx, userId);
    const recruits = await countRecruits(tx, userId);
    const fan = await countFan(tx, userId);
    const bugs = await countBughunter(tx, userId);

    const pools: Pools = new Map();
    for (const o of outcomes) pools.set(o.marketId, (pools.get(o.marketId) ?? new Map<string, number>()).set(o.id, o.pool));
    const festivalTotals = new Map(totals.filter((t) => t.festivalId).map((t) => [t.festivalId!, t._count._all]));

    const updates: Update[] = [
      ...predictionUpdates(stakes, pools, festivalTotals, now),
      ...checkinHistoryUpdates(checkins),
      { key: "anniversary", set: anniversaryReached(u.createdAt, now) ? 1 : 0 },
      { key: "quiz-master", set: quiz ? 1 : 0 },
      { key: "mix-player", set: quizzes },
      { key: "first-word", set: comment ? 1 : 0 },
      { key: "soul", set: soul },
      { key: "recruiter", set: recruits },
      { key: "fan", set: fan },
      { key: "insider", set: insiderSteps(u) },
      { key: "bughunter", set: bugs },
      { key: "first-1000", set: (earlier[0]?.n ?? FIRST_USERS) < FIRST_USERS ? 1 : 0 },
    ];
    // month-champion is written only by the monthly job (it may already have a row): read every key once
    const rows = await loadRows(tx, userId, ACHIEVEMENTS.map((a) => a.key));
    await applyUpdates(tx, userId, updates, now, rows);
    // what the first count finds is history, not news: the site announces only tiers reached after it
    await tx.$executeRaw`UPDATE "UserAchievement" SET "seenTier" = "tier" WHERE "userId" = ${userId}`;
    await tx.user.update({ where: { id: userId }, data: { achievementsAt: now }, select: { id: true } });
    return true;
  }, { timeout: 30_000 });
}
