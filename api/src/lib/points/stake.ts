// api/src/lib/points/stake.ts — one transaction: checks, debit, Stake row, outcome pool.
import { prisma } from "../prisma";
import { HttpError } from "../httpError";
import { applyPoints, grantSignupBonus } from "./ledger";
import type { MarketStatus } from "../../generated/prisma/client";
import { acceptsStakes } from "./market";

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

    // Lock the market row and read its state in one statement. Serializes with settleMarket, which claims
    // the row (UPDATE) before reading stakes; under READ COMMITTED this sees the latest committed status.
    const rows = await tx.$queryRaw<{ id: string; status: MarketStatus; closesAt: Date }[]>`
      SELECT "id", "status", "closesAt" FROM "Market" WHERE "slug" = ${i.slug} FOR SHARE`;
    const market = rows[0];
    if (!market || market.status === "DRAFT") throw new HttpError(404, "not_found", "Market not found");
    if (!acceptsStakes(market, i.now)) throw new HttpError(409, "market_closed", "Market is closed");
    const outcomes = await tx.marketOutcome.findMany({ where: { marketId: market.id }, select: { id: true } });
    if (!outcomes.some((o) => o.id === i.outcomeId)) throw new HttpError(400, "bad_outcome", "Outcome is not in this market");

    await grantSignupBonus(tx, i.userId);
    const debited = await applyPoints(tx, { userId: i.userId, delta: -i.amount, reason: "STAKE", key: `stake:${i.requestId}`, marketId: market.id });
    // The key is taken: a concurrent request with the same requestId won the race.
    if (!debited) throw new HttpError(409, "duplicate_request", "requestId already used");
    const stake = await tx.stake.create({
      data: { userId: i.userId, marketId: market.id, outcomeId: i.outcomeId, amount: i.amount, requestId: i.requestId },
      select: { id: true },
    });
    await tx.marketOutcome.update({ where: { id: i.outcomeId }, data: { pool: { increment: i.amount } } });
    const u = await tx.user.findUniqueOrThrow({ where: { id: i.userId }, select: { points: true } });
    return { stakeId: stake.id, balance: u.points };
  });
}
