// api/src/lib/achievements/on-predictions.ts — stake placed (in placeStake's transaction) and market settled (in
// settleMarket's transaction, after the payouts). Both are increments, so they share the action's transaction.
import type { Tx } from "../points/ledger";
import { marketResult, mskYear, seasonStart, settleUpdates, wholeFestivalDone, winnerShare } from "./evaluate";
import { applyUpdates, loadRows, lockForAchievements, type Rows } from "./progress";
import { EMPTY_ROW, type Update } from "./rows";

const COUNTED = ["OPEN", "CLOSED", "RESOLVED"] as const;
export const SETTLE_KEYS = ["bullseye", "sniper", "against-crowd", "big-stake", "run-good"];

export async function onStakePlaced(tx: Tx, s: { userId: string; festivalId: string | null; now: Date }): Promise<void> {
  if (!(await lockForAchievements(tx, s.userId))) return;
  const rows = await loadRows(tx, s.userId, ["first-stake", "whole-festival", "whole-season"]);
  const ups: Update[] = [{ key: "first-stake", set: 1 }];
  if (s.festivalId) {
    if (rows.get("whole-festival")!.tier === 0) {
      const total = await tx.market.count({ where: { festivalId: s.festivalId, status: { in: [...COUNTED] } } });
      const mine = await tx.stake.findMany({
        where: { userId: s.userId, market: { festivalId: s.festivalId, status: { in: [...COUNTED] } } },
        distinct: ["marketId"], select: { marketId: true },
      });
      if (wholeFestivalDone(mine.length, total)) ups.push({ key: "whole-festival", set: 1 });
    }
    if (rows.get("whole-season")!.tier === 0) {
      const r = await tx.$queryRaw<{ n: number }[]>`
        SELECT count(DISTINCT m."festivalId")::int AS "n" FROM "Stake" s JOIN "Market" m ON m."id" = s."marketId"
        WHERE s."userId" = ${s.userId} AND s."createdAt" >= ${seasonStart(s.now)} AND m."festivalId" IS NOT NULL AND m."status" <> 'VOID'`;
      // this season's festivals; a new season restarts the count (Update.period)
      ups.push({ key: "whole-season", set: r[0]?.n ?? 0, period: mskYear(s.now) });
    }
  }
  await applyUpdates(tx, s.userId, ups, s.now, rows);
}

/** The settlement already holds FOR UPDATE on every staker (lockUsers), so no second lock per user here. */
export async function onMarketSettled(
  tx: Tx,
  m: { stakes: { userId: string | null; outcomeId: string; amount: number }[]; winnerId: string | null; refund: boolean; now: Date },
): Promise<void> {
  if (m.refund || m.winnerId === null) return; // a void or a refund is neither a win nor a miss
  const winnerId = m.winnerId;
  const lines = new Map<string, { outcomeId: string; amount: number }[]>();
  for (const st of m.stakes) if (st.userId) lines.set(st.userId, [...(lines.get(st.userId) ?? []), st]);
  if (lines.size === 0) return;
  const active = await tx.user.findMany({
    where: { id: { in: [...lines.keys()] }, achievementsAt: { not: null }, bannedAt: null },
    select: { id: true },
  });
  if (active.length === 0) return;
  const ids = active.map((u) => u.id).sort();
  const found = await tx.userAchievement.findMany({
    where: { userId: { in: ids }, key: { in: SETTLE_KEYS } },
    select: { userId: true, key: true, progress: true, current: true, tier: true },
  });
  const share = winnerShare(m.stakes, winnerId);
  for (const id of ids) {
    const rows: Rows = new Map(SETTLE_KEYS.map((k) => [k, EMPTY_ROW]));
    for (const r of found) if (r.userId === id) rows.set(r.key, { progress: r.progress, current: r.current, tier: r.tier });
    const mine = lines.get(id)!;
    const result = marketResult(mine, winnerId, false)!;
    const staked = mine.reduce((n, l) => n + l.amount, 0);
    await applyUpdates(tx, id, settleUpdates({ result, staked, share }, rows.get("sniper")!.current), m.now, rows);
  }
}
