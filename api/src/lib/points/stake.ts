// api/src/lib/points/stake.ts — one transaction: checks, debit, Stake row, outcome pool.
import { prisma } from "../prisma";
import { HttpError } from "../httpError";
import { applyPoints, grantSignupBonus } from "./ledger";
import { lockUsers } from "./referral";
import type { MarketStatus } from "../../generated/prisma/client";
import { acceptsStakes } from "./market";
import { onStakePlaced } from "../achievements/on-predictions";

export const MAX_STAKE = 1_000_000;

export interface StakeInput {
  userId: string;
  slug: string;
  outcomeId: string;
  amount: number;
  /** Client-generated; a repeat returns the stake already placed. */
  requestId: string;
  now: Date;
}

export async function placeStake(i: StakeInput): Promise<{ stakeId: string; balance: number }> {
  return prisma.$transaction(async (tx) => {
    const done = await tx.stake.findUnique({ where: { requestId: i.requestId }, select: { id: true, userId: true } });
    if (done && done.userId === i.userId) {
      const u = await tx.user.findUniqueOrThrow({ where: { id: i.userId }, select: { points: true } });
      return { stakeId: done.id, balance: u.points };
    }
    if (done) throw new HttpError(409, "duplicate_request", "requestId already used");

    // Fail fast without a lock: a stake on a closed market must not queue behind a long settlement holding the row.
    const peek = await tx.market.findUnique({ where: { slug: i.slug }, select: { id: true, status: true, closesAt: true, festivalId: true } });
    if (!peek || peek.status === "DRAFT") throw new HttpError(404, "not_found", "Market not found");
    if (!acceptsStakes(peek, i.now)) throw new HttpError(409, "market_closed", "Market is closed");

    // Lock the market row and read its state in one statement. Serializes with settleMarket, which claims
    // the row (UPDATE) before reading stakes; under READ COMMITTED this sees the latest committed status.
    const rows = await tx.$queryRaw<{ id: string; status: MarketStatus; closesAt: Date }[]>`
      SELECT "id", "status", "closesAt" FROM "Market" WHERE "slug" = ${i.slug} FOR SHARE`;
    const market = rows[0];
    if (!market || market.status === "DRAFT") throw new HttpError(404, "not_found", "Market not found");
    if (!acceptsStakes(market, i.now)) throw new HttpError(409, "market_closed", "Market is closed");
    const outcomes = await tx.marketOutcome.findMany({ where: { marketId: market.id }, select: { id: true } });
    if (!outcomes.some((o) => o.id === i.outcomeId)) throw new HttpError(400, "bad_outcome", "Outcome is not in this market");

    // The user row FOR UPDATE before the first ledger write: the PointsEntry insert takes KEY SHARE on it, and the
    // achievements' FOR UPDATE later would then deadlock two parallel stakes of one user. Order market → user, as in settlement.
    await lockUsers(tx, [i.userId]);
    await grantSignupBonus(tx, i.userId);
    const debited = await applyPoints(tx, { userId: i.userId, delta: -i.amount, reason: "STAKE", key: `stake:${i.requestId}`, marketId: market.id });
    if (!debited) {
      // The key is taken: a concurrent request with the same requestId won. Its INSERT was awaited by ours,
      // so the winner has committed and this fresh READ COMMITTED statement sees its stake.
      const winner = await tx.stake.findUnique({ where: { requestId: i.requestId }, select: { id: true, userId: true } });
      if (!winner || winner.userId !== i.userId) throw new HttpError(409, "duplicate_request", "requestId already used");
      const cur = await tx.user.findUniqueOrThrow({ where: { id: i.userId }, select: { points: true } });
      return { stakeId: winner.id, balance: cur.points };
    }
    const stake = await tx.stake.create({
      data: { userId: i.userId, marketId: market.id, outcomeId: i.outcomeId, amount: i.amount, requestId: i.requestId },
      select: { id: true },
    });
    await tx.marketOutcome.update({ where: { id: i.outcomeId }, data: { pool: { increment: i.amount } } });
    // Achievements (Первая ставка, Весь фестиваль, Весь сезон): the market is held FOR SHARE and the user row
    // FOR UPDATE (above) — the same order as settlement (market → users).
    await onStakePlaced(tx, { userId: i.userId, marketId: market.id, festivalId: peek.festivalId, now: i.now });
    const u = await tx.user.findUniqueOrThrow({ where: { id: i.userId }, select: { points: true } });
    return { stakeId: stake.id, balance: u.points };
  }, { timeout: 15_000 });
}
