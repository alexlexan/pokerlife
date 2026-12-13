// api/src/lib/points/checkin.ts — +10 once per UTC day; achievements: Регуляр, Ранняя пташка, the inviter's Рекрутер.
import { prisma } from "../prisma";
import { applyPoints, CHECKIN_POINTS, grantSignupBonus } from "./ledger";
import { creditReferrer, lockWithInviter } from "./referral";
import { onCheckin } from "../achievements/on-daily";

export const utcDay = (now: Date) => now.toISOString().slice(0, 10);
export const checkinKey = (userId: string, now: Date) => `checkin:${userId}:${utcDay(now)}`;

export async function checkin(userId: string, now: Date): Promise<{ granted: boolean; points: number }> {
  return prisma.$transaction(async (tx) => {
    const inviterId = await lockWithInviter(tx, userId);
    await grantSignupBonus(tx, userId);
    const key = checkinKey(userId, now);
    const granted = await applyPoints(tx, { userId, delta: CHECKIN_POINTS, reason: "CHECKIN", key });
    if (granted) await creditReferrer(tx, { friendId: userId, earned: CHECKIN_POINTS, source: "CHECKIN", sourceKey: key });
    if (granted) await onCheckin(tx, { userId, inviterId, yesterdayKey: checkinKey(userId, new Date(now.getTime() - 86_400_000)), now });
    const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { points: true } });
    return { granted, points: u.points };
  });
}
