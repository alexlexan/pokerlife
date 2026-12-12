// api/src/routes/agent/shop.ts — operator side of the points shop (nr-admin shop orders | done | cancel).
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { applyPoints } from "../../lib/points/ledger";

const router = Router();
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const STATUSES = new Set(["NEW", "DONE", "CANCELLED"]);

// GET /agent/shop/orders?status=NEW — oldest first, 100
router.get("/shop/orders", asyncHandler(async (req, res) => {
  const status = str(req.query.status);
  if (status && !STATUSES.has(status)) { sendError(res, 400, "invalid_status", "status: NEW | DONE | CANCELLED"); return; }
  const orders = await prisma.shopOrder.findMany({
    where: status ? { status: status as "NEW" | "DONE" | "CANCELLED" } : {},
    orderBy: { createdAt: "asc" }, take: 100,
    select: {
      id: true, itemId: true, price: true, month: true, status: true, details: true, note: true, createdAt: true,
      user: { select: { id: true, email: true, nickname: true, telegramUsername: true } },
    },
  });
  res.json({ orders });
}));

async function openOrder(id: string) {
  return prisma.shopOrder.findUnique({ where: { id }, select: { id: true, status: true, userId: true, price: true } });
}

// POST /agent/shop/orders/:id/done {note}
router.post("/shop/orders/:id/done", asyncHandler(async (req, res) => {
  const note = str(req.body?.note);
  if (!note) { sendError(res, 400, "invalid_body", "note required: what was issued"); return; }
  const o = await openOrder(req.params.id as string);
  if (!o) { sendError(res, 404, "not_found", "Order not found"); return; }
  if (o.status !== "NEW") { sendError(res, 409, "not_new", `Order is ${o.status}`); return; }
  await prisma.shopOrder.update({ where: { id: o.id }, data: { status: "DONE", note, doneAt: new Date() } });
  res.json({ id: o.id, status: "DONE" });
}));

// POST /agent/shop/orders/:id/cancel {note} — refunds the price
router.post("/shop/orders/:id/cancel", asyncHandler(async (req, res) => {
  const note = str(req.body?.note);
  if (!note) { sendError(res, 400, "invalid_body", "note required: why cancelled"); return; }
  const o = await openOrder(req.params.id as string);
  if (!o) { sendError(res, 404, "not_found", "Order not found"); return; }
  if (o.status !== "NEW") { sendError(res, 409, "not_new", `Order is ${o.status}`); return; }
  await prisma.$transaction(async (tx) => {
    await tx.shopOrder.update({ where: { id: o.id }, data: { status: "CANCELLED", note, doneAt: new Date() } });
    await applyPoints(tx, { userId: o.userId, delta: o.price, reason: "REFUND", key: `shop-refund:${o.id}`, note: `shop: ${note}` });
  });
  res.json({ id: o.id, status: "CANCELLED" });
}));

export default router;
