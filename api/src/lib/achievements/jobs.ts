// api/src/lib/achievements/jobs.ts — the only scheduled achievement work (run daily by jobs/achievements-cron.ts):
// «Год с нами» for users registered on this date in past years, «Чемпион месяца» for each finished MSK month.
import { prisma } from "../prisma";
import { prizeMonth } from "../shop/month";
import { anniversaryReached, anniversaryWindows, championLevel, monthStartUtc, monthsToRun, nextMonth } from "./evaluate";
import { applyUpdates, lockForAchievements } from "./progress";

export const MONTH_CHAMPION_CONFIG = "achievements.monthChampion";
const TOP = 100;

/** Returns how many users got «Год с нами» now. Range scans on User(createdAt): ~9 days of sign-ups per past year (anniversaryWindows). */
export async function runAnniversaries(now: Date): Promise<number> {
  const first = await prisma.user.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } });
  if (!first) return 0;
  const windows = anniversaryWindows(now, first.createdAt);
  if (windows.length === 0) return 0;
  const users = await prisma.user.findMany({
    where: {
      OR: windows.map((w) => ({ createdAt: { gte: w.from, lt: w.to } })),
      achievementsAt: { not: null }, // not counted yet = the backfill gives it
      bannedAt: null,
      achievements: { none: { key: "anniversary", tier: { gte: 1 } } },
    },
    select: { id: true, createdAt: true },
  });
  let n = 0;
  for (const u of users) {
    if (!anniversaryReached(u.createdAt, now)) continue;
    // one user's failure (a lock timeout…) must not stop the others: logged, skipped, retried by the next run's window
    try {
      const got = await prisma.$transaction(async (tx) => {
        if (!(await lockForAchievements(tx, u.id))) return 0;
        return (await applyUpdates(tx, u.id, [{ key: "anniversary", set: 1 }], now)).length;
      });
      if (got) n++;
    } catch (e) {
      console.error(`[achievements] anniversary for user ${u.id} failed:`, e);
    }
  }
  return n;
}

/**
 * Monthly ranking of MSK month M: Σ(payout − amount) of the user's stakes in markets RESOLVED in M (= their STAKE +
 * PAYOUT/REFUND ledger entries of those markets), net > 0, not banned; ties → earlier sign-up. Top 100 get level
 * 3 / 2 / 1 (#1 / top 10 / top 100), counted or not (the backfill never computes this key). Months already done are
 * remembered in Config; a missed month is caught up on the next run. A user whose write fails is logged and skipped
 * (the month is recorded anyway, so it is not retried: an operator re-run would need the Config value moved back).
 */
export async function runMonthChampions(now: Date): Promise<string[]> {
  const last = (await prisma.config.findUnique({ where: { key: MONTH_CHAMPION_CONFIG }, select: { value: true } }))?.value ?? null;
  const first = await prisma.market.findFirst({ where: { status: "RESOLVED", resolvedAt: { not: null } }, orderBy: { resolvedAt: "asc" }, select: { resolvedAt: true } });
  if (!first?.resolvedAt) return [];
  const months = monthsToRun(last, prizeMonth(first.resolvedAt), now);
  for (const month of months) {
    const from = monthStartUtc(month);
    const to = monthStartUtc(nextMonth(month));
    const ranked = await prisma.$queryRaw<{ userId: string; net: number }[]>`
      SELECT s."userId", SUM(COALESCE(s."payout", 0) - s."amount")::int AS "net"
      FROM "Stake" s JOIN "Market" m ON m."id" = s."marketId" JOIN "User" u ON u."id" = s."userId"
      WHERE m."status" = 'RESOLVED' AND m."resolvedAt" >= ${from} AND m."resolvedAt" < ${to} AND u."bannedAt" IS NULL
      GROUP BY s."userId", u."createdAt"
      HAVING SUM(COALESCE(s."payout", 0) - s."amount") > 0
      ORDER BY "net" DESC, u."createdAt" ASC
      LIMIT ${TOP}`;
    for (const [i, r] of ranked.entries()) {
      // one user's failure (a lock timeout…) must not hold the month back: logged, skipped, the month still recorded
      try {
        await prisma.$transaction(async (tx) => {
          if (!(await lockForAchievements(tx, r.userId, { evenUninitialised: true }))) return;
          await applyUpdates(tx, r.userId, [{ key: "month-champion", set: championLevel(i + 1) }], now);
        });
      } catch (e) {
        console.error(`[achievements] month-champion ${month} for user ${r.userId} failed:`, e);
      }
    }
    await prisma.config.upsert({ where: { key: MONTH_CHAMPION_CONFIG }, create: { key: MONTH_CHAMPION_CONFIG, value: month }, update: { value: month } });
  }
  return months;
}
