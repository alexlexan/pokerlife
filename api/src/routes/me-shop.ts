// api/src/routes/me-shop.ts — my side of the points shop. Mounted inside routes/me.ts, behind its requireAuth.
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { Prisma } from "../generated/prisma/client";
import { buyBodySchema, equipBodySchema } from "../contracts/shop";
import { buyItem } from "../lib/shop/buy";
import { itemById } from "../lib/shop/catalog";
import { prizeBlocks } from "../lib/shop/eligibility";
import { alertNewOrder } from "../lib/shop/alert";

const router = Router();
const SLOT_COLUMN = { FRAME: "frameId", NICK: "nickStyleId", BADGE: "badgeId" } as const;

// GET /me/shop
router.get("/shop", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const [u, owned, orders] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { points: true, createdAt: true, frameId: true, nickStyleId: true, badgeId: true } }),
    prisma.userCosmetic.findMany({ where: { userId }, select: { itemId: true }, orderBy: { createdAt: "asc" } }),
    prisma.shopOrder.findMany({
      where: { userId }, orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, itemId: true, price: true, status: true, details: true, note: true, createdAt: true },
    }),
  ]);
  res.json({
    points: u.points,
    owned: owned.map((o) => o.itemId),
    equipped: { frame: u.frameId, nick: u.nickStyleId, badge: u.badgeId },
    prizeBlocks: prizeBlocks({ createdAt: u.createdAt, now: new Date() }),
    orders: orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
  });
}));

// POST /me/shop/buy {itemId, requestId, details?}
router.post("/shop/buy", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) { sendError(res, 403, "banned", "Banned users cannot spend points"); return; }
  const body = buyBodySchema.safeParse(req.body);
  if (!body.success) { sendError(res, 400, "invalid_body", "itemId and a UUID requestId required"); return; }
  try {
    const result = await buyItem({ userId: req.userId!, ...body.data, now: new Date() });
    const { replay, ...out } = result; // replay is internal; the response matches buyResultSchema
    if (out.kind === "order" && !replay) void alertNewOrder(out.orderId);
    res.json(out);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") { sendError(res, 409, "duplicate_request", "Already processed"); return; }
    throw e;
  }
}));

// POST /me/shop/equip {slot, itemId|null}
router.post("/shop/equip", asyncHandler(async (req: AuthRequest, res) => {
  const body = equipBodySchema.safeParse(req.body);
  if (!body.success) { sendError(res, 400, "invalid_body", "slot and itemId (or null) required"); return; }
  const { slot, itemId } = body.data;
  // Banned users may still equip items they already own (no points move) — intended.
  if (itemId !== null) {
    if (itemById(itemId)?.slot !== slot) { sendError(res, 400, "wrong_slot", "Item does not fit this slot"); return; }
    const own = await prisma.userCosmetic.findUnique({ where: { userId_itemId: { userId: req.userId!, itemId } }, select: { itemId: true } });
    if (!own) { sendError(res, 409, "not_owned", "Buy it first"); return; }
  }
  await prisma.user.update({ where: { id: req.userId! }, data: { [SLOT_COLUMN[slot]]: itemId } });
  res.json({ ok: true });
}));

export default router;
