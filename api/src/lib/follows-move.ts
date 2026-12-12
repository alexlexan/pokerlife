// api/src/lib/follows-move.ts — a channel that gets a player: its followers follow the player instead (one card, one bell).
import type { Prisma } from "../generated/prisma/client";

/**
 * Moves subscriptions of channel `streamId` to player `playerId` (same pattern as the player merge):
 * a user who already follows the player loses the channel row, everyone else keeps it as a player follow
 * (notify and createdAt stay).
 */
export async function moveStreamFollowsToPlayer(tx: Prisma.TransactionClient, streamId: string, playerId: string): Promise<void> {
  const already = await tx.subscription.findMany({ where: { playerId }, select: { userId: true } });
  await tx.subscription.deleteMany({ where: { streamId, userId: { in: already.map((s) => s.userId) } } });
  await tx.subscription.updateMany({ where: { streamId }, data: { streamId: null, playerId } });
}
