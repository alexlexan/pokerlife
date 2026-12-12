// api/src/routes/shop.ts — GET /shop: the catalog with this month's stock left (public, no auth).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { CATALOG, isPrize } from "../lib/shop/catalog";
import { prizeMonth } from "../lib/shop/month";

const router = Router();

router.get("/", asyncHandler(async (_req, res) => {
  const month = prizeMonth(new Date());
  const sold = await prisma.shopOrder.groupBy({ by: ["itemId"], where: { month, status: { not: "CANCELLED" } }, _count: { _all: true } });
  const soldBy = new Map(sold.map((s) => [s.itemId, s._count._all]));
  res.json({
    month,
    items: CATALOG.map((i) => {
      const prize = isPrize(i);
      return {
        id: i.id, category: i.category, title: i.title, titleEn: i.titleEn, price: i.price,
        usd: i.usd ?? null, slot: i.slot ?? null, rank: i.rank ?? null, soon: !!i.soon,
        stock: prize ? i.monthlyStock! : null,
        left: prize ? Math.max(0, i.monthlyStock! - (soldBy.get(i.id) ?? 0)) : null,
      };
    }),
  });
}));

export default router;
