// api/src/lib/shop/buy.ts — one purchase = one transaction under a per-month advisory lock (no overselling, no double prize).
import { prisma } from "../prisma";
import { HttpError } from "../httpError";
import { applyPoints } from "../points/ledger";
import { itemById, isPrize } from "./catalog";
import { prizeMonth } from "./month";
import { ladderBlock, prizeBlocks } from "./eligibility";

export interface BuyInput { userId: string; itemId: string; requestId: string; details?: string | null; now: Date }
export type BuyResult =
  | { kind: "order"; orderId: string; points: number; replay?: true } // replay: internal, a retry of a purchase already made
  | { kind: "cosmetic"; itemId: string; points: number; replay?: true };

export async function buyItem(b: BuyInput): Promise<BuyResult> {
  const item = itemById(b.itemId);
  if (!item) throw new HttpError(404, "unknown_item", "No such item");
  if (item.soon) throw new HttpError(409, "not_available", "Not available yet");
  const month = prizeMonth(b.now);

  return prisma.$transaction(async (tx) => {
    // One lock per shop month (stock is counted per month); cosmetics wait on it too, harmless at this volume.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`shop:${month}`}))`;
    const key = `shop:${b.requestId}`;
    const balance = async () => (await tx.user.findUniqueOrThrow({ where: { id: b.userId }, select: { points: true } })).points;
    const duplicate = () => new HttpError(409, "duplicate_request", "Request id already used");

    // The same request again: a network retry of a purchase that went through returns the original result;
    // a requestId spent on something else must not get a free item.
    const prev = await tx.pointsEntry.findUnique({ where: { key }, select: { userId: true, note: true } });
    if (prev) {
      if (prev.userId !== b.userId || prev.note !== item.id) throw duplicate();
      if (!isPrize(item)) return { kind: "cosmetic", itemId: item.id, points: await balance(), replay: true };
      const order = await tx.shopOrder.findUnique({ where: { requestId: b.requestId }, select: { id: true } });
      if (!order) throw duplicate();
      return { kind: "order", orderId: order.id, points: await balance(), replay: true };
    }

    const user = await tx.user.findUniqueOrThrow({ where: { id: b.userId }, select: { createdAt: true } });

    if (isPrize(item)) {
      const blocks = prizeBlocks({ createdAt: user.createdAt, now: b.now });
      if (blocks.length) throw new HttpError(403, "not_eligible", "Prize rules not met", { blocks });
      const sold = await tx.shopOrder.count({ where: { itemId: item.id, month, status: { not: "CANCELLED" } } });
      if (sold >= item.monthlyStock!) throw new HttpError(409, "out_of_stock", "Sold out this month");
      const order = await tx.shopOrder.create({
        data: { userId: b.userId, itemId: item.id, price: item.price, month, requestId: b.requestId, details: b.details ?? null },
        select: { id: true },
      });
      if (!(await applyPoints(tx, { userId: b.userId, delta: -item.price, reason: "SPEND", key, note: item.id }))) throw duplicate(); // note = item id: retry detection above relies on it
      return { kind: "order", orderId: order.id, points: await balance() };
    }

    const owned = new Set((await tx.userCosmetic.findMany({ where: { userId: b.userId }, select: { itemId: true } })).map((c) => c.itemId));
    if (owned.has(item.id)) throw new HttpError(409, "already_owned", "Already owned");
    const needs = ladderBlock(item, owned);
    if (needs) throw new HttpError(409, "ladder_order", "Buy the previous badge first", { needs });
    await tx.userCosmetic.create({ data: { userId: b.userId, itemId: item.id } });
    if (!(await applyPoints(tx, { userId: b.userId, delta: -item.price, reason: "SPEND", key, note: item.id }))) throw duplicate(); // note = item id: retry detection above relies on it
    return { kind: "cosmetic", itemId: item.id, points: await balance() };
  });
}
