// api/src/lib/achievements/recount.ts — achievements recomputed from the DB inside the action's transaction, after
// its write (❤️ on a comment → its author's «Душа компании», follow → «Фанат», profile → «Свой человек», report fixed →
// «Багхантер», a friend's 3rd+ bonus day or a late referral link → the inviter's «Рекрутер»). The count is max(old, new), so a recount can never take earned progress away.
// Lock order: the caller locks every user row it writes FOR UPDATE (lockUsers, id order) before its own write; this
// takes FOR UPDATE on `userId` again (a no-op then). An error here rolls the action back, like an increment trigger.
import type { Tx } from "../points/ledger";
import { achievementByKey, maxTier } from "./catalog";
import { countBughunter, countFan, countInsider, countRecruits, countSoul } from "./counters";
import { applyUpdates, loadRows, lockForAchievements } from "./progress";

export type RecountKey = "soul" | "fan" | "insider" | "bughunter" | "recruiter";
const COUNT: Record<RecountKey, (tx: Tx, userId: string) => Promise<number>> = {
  soul: countSoul, fan: countFan, insider: countInsider, bughunter: countBughunter, recruiter: countRecruits,
};

export async function recount(tx: Tx, key: RecountKey, userId: string, now = new Date()): Promise<void> {
  if (!(await lockForAchievements(tx, userId))) return;
  const rows = await loadRows(tx, userId, [key]);
  if (rows.get(key)!.tier >= maxTier(achievementByKey(key)!)) return; // gold already: skip the count
  await applyUpdates(tx, userId, [{ key, set: await COUNT[key](tx, userId) }], now, rows);
}
