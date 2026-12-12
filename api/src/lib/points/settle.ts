// api/src/lib/points/settle.ts — resolve (winner) or void (winner null) a market: pays out in one transaction.
import { prisma } from "../prisma";
import { HttpError } from "../httpError";
import { applyPoints } from "./ledger";
import { computePayouts } from "./payouts";
import { creditReferrer } from "./referral";

export interface SettleResult {
  slug: string;
  status: "RESOLVED" | "VOID";
  stakes: number;
  paid: number;
  burned: number;
  refund: boolean;
}

/** `winner`: outcome id or exact label (RU or EN); null = void. Only OPEN/CLOSED markets; a second call → 409. */
export async function settleMarket(slug: string, winner: string | null): Promise<SettleResult> {
  return prisma.$transaction(
    async (tx) => {
      const m = await tx.market.findUnique({
        where: { slug },
        select: { id: true, status: true, outcomes: { select: { id: true, label: true, labelEn: true } } },
      });
      if (!m) throw new HttpError(404, "not_found", "Market not found");
      if (m.status !== "OPEN" && m.status !== "CLOSED") throw new HttpError(409, "not_settleable", `Market is ${m.status}`);

      let winnerId: string | null = null;
      if (winner !== null) {
        const o = m.outcomes.find((x) => x.id === winner || x.label === winner || x.labelEn === winner);
        if (!o) throw new HttpError(400, "bad_outcome", `No outcome "${winner}"; have: ${m.outcomes.map((x) => x.label).join(", ")}`);
        winnerId = o.id;
      }

      // Claim the market first: the UPDATE takes the row lock (waits for in-flight stakes holding FOR SHARE),
      // so the stakes read below are final and no stake can be added after it.
      const status = winnerId === null ? "VOID" : "RESOLVED";
      const claimed = await tx.market.updateMany({
        where: { id: m.id, status: { in: ["OPEN", "CLOSED"] } },
        data: { status, winnerId, resolvedAt: new Date() },
      });
      if (claimed.count === 0) throw new HttpError(409, "not_settleable", "Market was already settled");

      const stakes = await tx.stake.findMany({
        where: { marketId: m.id },
        select: { id: true, userId: true, outcomeId: true, amount: true },
        // Same lock order (by user) in concurrent settlements of different markets: no deadlocks on User rows.
        orderBy: [{ userId: "asc" }, { id: "asc" }],
      });
      const s = computePayouts(stakes, winnerId);
      let paid = 0;
      let burned = s.burned;
      const earnings: { friendId: string; earned: number; stakeId: string }[] = [];
      for (const st of stakes) {
        const p = s.payouts[st.id] ?? 0;
        await tx.stake.update({ where: { id: st.id }, data: { payout: st.userId ? p : 0 } });
        if (p <= 0) continue;
        if (!st.userId) {
          burned += p; // the user was deleted: the payout is burned
          continue;
        }
        // One key per stake in any mode, so a stake can never be paid twice.
        const applied = await applyPoints(tx, { userId: st.userId, delta: p, reason: s.refund ? "REFUND" : "PAYOUT", key: `settle:${st.id}`, marketId: m.id });
        if (applied) paid += p;
        if (applied && !s.refund && p > st.amount) earnings.push({ friendId: st.userId, earned: p - st.amount, stakeId: st.id });
      }
      // Inviters' 10% of the winners' profit (lib/points/referral.ts); after the payouts, same user order.
      for (const e of earnings.sort((a, b) => a.friendId.localeCompare(b.friendId))) {
        await creditReferrer(tx, { friendId: e.friendId, earned: e.earned, source: "PAYOUT", sourceKey: `settle:${e.stakeId}`, marketId: m.id });
      }
      return { slug, status, stakes: stakes.length, paid, burned, refund: s.refund };
    },
    { timeout: 60_000 },
  );
}
