// api/src/lib/points/settle.ts — resolve (winner) or void (winner null) a market: pays out in one transaction.
import { prisma } from "../prisma";
import { HttpError } from "../httpError";
import { applyPoints } from "./ledger";
import { computePayouts } from "./payouts";
import { creditReferrer, lockUsers } from "./referral";
import { onMarketSettled } from "../achievements/on-predictions";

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
        orderBy: [{ userId: "asc" }, { id: "asc" }],
      });
      const s = computePayouts(stakes, winnerId);
      // Lock every balance this settlement writes — stakers and their inviters — in id order, before any write.
      const stakerIds = [...new Set(stakes.map((st) => st.userId).filter((x): x is string => !!x))];
      const stakers = stakerIds.length
        ? await tx.user.findMany({ where: { id: { in: stakerIds } }, select: { id: true, referredById: true } })
        : [];
      await lockUsers(tx, [...stakerIds, ...stakers.map((u) => u.referredById)]);

      let paid = 0;
      let burned = s.burned;
      // Per user in this market: Σ payouts − Σ stakes (a hedge on every outcome earns nothing).
      const profit = new Map<string, number>();
      for (const st of stakes) {
        const p = s.payouts[st.id] ?? 0;
        await tx.stake.update({ where: { id: st.id }, data: { payout: st.userId ? p : 0 } });
        if (st.userId) profit.set(st.userId, (profit.get(st.userId) ?? 0) + p - st.amount);
        if (p <= 0) continue;
        if (!st.userId) {
          burned += p; // the user was deleted: the payout is burned
          continue;
        }
        // One key per stake in any mode, so a stake can never be paid twice.
        const applied = await applyPoints(tx, { userId: st.userId, delta: p, reason: s.refund ? "REFUND" : "PAYOUT", key: `settle:${st.id}`, marketId: m.id });
        if (applied) paid += p;
      }
      // Inviters' 10% of each friend's profit in this market (lib/points/referral.ts): once per user per market.
      if (!s.refund) {
        for (const [friendId, earned] of [...profit].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
          if (earned <= 0) continue;
          await creditReferrer(tx, { friendId, earned, source: "PAYOUT", sourceKey: `settle:${m.id}:${friendId}`, marketId: m.id });
        }
      }
      // Achievements of the stakers (В точку, Снайпер, …): every staker is already locked above.
      await onMarketSettled(tx, { stakes, winnerId, refund: s.refund, now: new Date() });
      return { slug, status, stakes: stakes.length, paid, burned, refund: s.refund };
    },
    { timeout: 60_000 },
  );
}
