// api/src/routes/markets.ts — public prediction markets + placing a stake (spec 2026-12-10-predictions-points-design.md).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, type AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { MARKET_SELECT, marketDto, statusWhere } from "../lib/points/market";
import { MAX_STAKE, placeStake } from "../lib/points/stake";
import { USER_FACE, publicUser } from "../lib/profile/public-user";

const router = Router();

// GET /markets?status=open|closed|resolved|all&festival=<slug> — up to 50 cards
router.get("/", asyncHandler(async (req, res) => {
  const now = new Date();
  const status = typeof req.query.status === "string" ? req.query.status : "open";
  const where = statusWhere(status, now);
  if (!where) {
    sendError(res, 400, "invalid_status", "status: open | closed | resolved | all");
    return;
  }
  const festival = typeof req.query.festival === "string" && req.query.festival ? req.query.festival : undefined;
  const rows = await prisma.market.findMany({
    where: { ...where, ...(festival ? { festival: { slug: festival } } : {}) },
    orderBy: status === "resolved" ? { resolvedAt: "desc" } : { closesAt: "asc" },
    take: 50,
    select: MARKET_SELECT,
  });
  res.json({ markets: rows.map((r) => marketDto(r, now)) });
}));

// GET /markets/:slug — one market + the last 20 stakes
router.get("/:slug", asyncHandler(async (req, res) => {
  const row = await prisma.market.findFirst({
    where: { slug: req.params.slug as string, status: { not: "DRAFT" } },
    select: {
      ...MARKET_SELECT,
      stakes: { where: { user: { bannedAt: null } }, orderBy: { createdAt: "desc" }, take: 20, select: { outcomeId: true, amount: true, createdAt: true, user: { select: USER_FACE } } },
    },
  });
  if (!row) {
    sendError(res, 404, "not_found", "Market not found");
    return;
  }
  const { stakes, ...market } = row;
  res.json({
    ...marketDto(market, new Date()),
    recent: stakes.map((s) => ({ outcomeId: s.outcomeId, amount: s.amount, createdAt: s.createdAt.toISOString(), user: s.user ? publicUser(s.user) : null })),
  });
}));

// POST /markets/:slug/stakes {outcomeId, amount, requestId} — signed-in, not banned
router.post("/:slug/stakes", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const b = (req.body ?? {}) as { outcomeId?: unknown; amount?: unknown; requestId?: unknown };
  if (typeof b.outcomeId !== "string" || !b.outcomeId) {
    sendError(res, 400, "invalid_body", "outcomeId required");
    return;
  }
  if (typeof b.amount !== "number" || !Number.isInteger(b.amount) || b.amount < 1 || b.amount > MAX_STAKE) {
    sendError(res, 400, "invalid_amount", `amount: an integer 1…${MAX_STAKE}`);
    return;
  }
  if (typeof b.requestId !== "string" || b.requestId.length < 8 || b.requestId.length > 64) {
    sendError(res, 400, "invalid_body", "requestId: 8–64 chars");
    return;
  }
  if (req.userBanned) {
    sendError(res, 403, "banned", "Banned users cannot make predictions");
    return;
  }
  const r = await placeStake({ userId: req.userId!, slug: req.params.slug as string, outcomeId: b.outcomeId, amount: b.amount, requestId: b.requestId, now: new Date() });
  res.status(201).json(r);
}));

export default router;
