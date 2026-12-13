// api/src/lib/quests/take.ts — «Взять» / «Отказаться». Only `takenAt` changes: progress and tiers stay, so a quest taken
// again continues. A finished quest (last tier) can't be taken. The caller runs ensureAchievements() first.
// The pace bucket (`paceAt`, rules.ts paceTake) starts empty on the first take (the first slot comes one dwell later) and is never reset after:
// flooding take/drop gains no slots.
import { prisma } from "../prisma";
import { achievementByKey, maxTier } from "../achievements/catalog";
import { lockForAchievements } from "../achievements/progress";
import { isQuestKey, paceStart } from "./rules";

const SELECT = {
  key: true, progress: true, current: true, tier: true, tierAt: true, takenAt: true, markDay: true, markCount: true, paceAt: true,
} as const;
export type QuestRowOut = {
  key: string; progress: number; current: number; tier: number; tierAt: Date | null;
  takenAt: Date | null; markDay: number; markCount: number; paceAt: Date | null;
};
export type ToggleResult = { row: QuestRowOut } | { error: "unknown_quest" | "finished" | "banned" };

export async function setQuestTaken(userId: string, key: string, taken: boolean, now = new Date()): Promise<ToggleResult> {
  const a = achievementByKey(key);
  if (!a?.quest || !isQuestKey(key)) return { error: "unknown_quest" };
  return prisma.$transaction(async (tx): Promise<ToggleResult> => {
    // the user row first (5a lock order), then the quest row
    if (!(await lockForAchievements(tx, userId))) return { error: "banned" };
    const row = await tx.userAchievement.findUnique({ where: { userId_key: { userId, key } }, select: SELECT });
    if (!taken && !row) {
      return { row: { key, progress: 0, current: 0, tier: 0, tierAt: null, takenAt: null, markDay: 0, markCount: 0, paceAt: null } };
    }
    if (taken && row && row.tier >= maxTier(a)) return { error: "finished" };
    const takenAt = taken ? (row?.takenAt ?? now) : null;
    const pace = taken && !row?.paceAt ? { paceAt: paceStart(now) } : {};
    const saved = await tx.userAchievement.upsert({
      where: { userId_key: { userId, key } },
      create: { userId, key, takenAt, ...pace },
      update: { takenAt, ...pace },
      select: SELECT,
    });
    return { row: saved };
  });
}
