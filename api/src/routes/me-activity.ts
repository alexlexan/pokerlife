// api/src/routes/me-activity.ts — tab «Мои прогнозы»: my markets, referrals, points history, referrer claim.
// Mounted inside routes/me.ts, behind its requireAuth (so the user is resolved once per request).
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { MARKET_SELECT, effectiveStatus, marketDto } from "../lib/points/market";
import { USER_FACE, publicUser } from "../lib/profile/public-user";
import { Prisma } from "../generated/prisma/client";
import { canLinkReferrer } from "../lib/referral/claim";
import { lockUsers } from "../lib/points/referral";
import { recount } from "../lib/achievements/recount";
import { isRefCode, newRefCode } from "../lib/referral/code";
import { itemById } from "../lib/shop/catalog";
import { achievementByKey } from "../lib/achievements/catalog";

const router = Router();

const REF_SOURCES = new Set(["CHECKIN", "QUIZ", "PAYOUT"]);

const SHOP_SPEND = "shop:"; // SPEND key; note = item id (lib/shop/buy.ts)
const SHOP_REFUND = "shop-refund:"; // REFUND key = shop-refund:<orderId> (routes/agent/shop.ts)

/** The catalog item of a shop SPEND / REFUND entry; null for any other entry or an item no longer sold. */
const shopItemOf = (key: string, note: string | null, orderItem: Map<string, string>) => {
  const id = key.startsWith(SHOP_SPEND) ? note
    : key.startsWith(SHOP_REFUND) ? orderItem.get(key.slice(SHOP_REFUND.length)) ?? null
      : null;
  const item = id ? itemById(id) : undefined;
  return item ? { id: item.id, title: item.title, titleEn: item.titleEn } : null;
};

const ACH = "ach:"; // ACHIEVEMENT key = ach:<userId>:<achievement key>:<tier> (lib/achievements/progress.ts)

/** The achievement of an ACHIEVEMENT entry; null for any other entry or a key no longer in the catalog. */
const achievementOf = (key: string) => {
  if (!key.startsWith(ACH)) return null;
  const a = achievementByKey(key.split(":")[2] ?? "");
  return a ? { key: a.key, title: a.title, titleEn: a.titleEn } : null;
};

// GET /me/points/history?cursor=<entryId>&limit=20 — newest first
router.get("/points/history", asyncHandler(async (req: AuthRequest, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
  const cursor = typeof req.query.cursor === "string" && req.query.cursor ? req.query.cursor : undefined;
  const page = await prisma.pointsEntry.findMany({
    where: { userId: req.userId! },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1, // the extra row only says whether there is a next page
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, delta: true, reason: true, key: true, note: true, fromUserId: true, marketId: true, createdAt: true },
  });
  const rows = page.slice(0, limit);
  const marketIds = [...new Set(rows.map((r) => r.marketId).filter((x): x is string => !!x))];
  const requestIds = rows.filter((r) => r.reason === "STAKE" && r.key.startsWith("stake:")).map((r) => r.key.slice("stake:".length));
  const friendIds = [...new Set(rows.map((r) => r.fromUserId).filter((x): x is string => !!x))];
  const orderIds = rows.filter((r) => r.key.startsWith(SHOP_REFUND)).map((r) => r.key.slice(SHOP_REFUND.length));
  const [markets, stakes, friends, orders] = await Promise.all([
    prisma.market.findMany({ where: { id: { in: marketIds } }, select: { id: true, slug: true, question: true, questionEn: true } }),
    prisma.stake.findMany({ where: { requestId: { in: requestIds } }, select: { requestId: true, outcome: { select: { label: true, labelEn: true } } } }),
    prisma.user.findMany({ where: { id: { in: friendIds } }, select: { id: true, ...USER_FACE } }),
    orderIds.length ? prisma.shopOrder.findMany({ where: { id: { in: orderIds } }, select: { id: true, itemId: true } }) : [],
  ]);
  const orderItem = new Map(orders.map((o) => [o.id, o.itemId]));
  const marketById = new Map(markets.map((m) => [m.id, { slug: m.slug, question: m.question, questionEn: m.questionEn }]));
  const outcomeByRequest = new Map(stakes.map((s) => [s.requestId, s.outcome]));
  const friendById = new Map(friends.map((f) => [f.id, { name: publicUser(f).name }]));
  res.json({
    entries: rows.map((r) => ({
      id: r.id,
      delta: r.delta,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
      market: (r.marketId && marketById.get(r.marketId)) || null,
      outcome: r.reason === "STAKE" ? outcomeByRequest.get(r.key.slice("stake:".length)) ?? null : null,
      friend: r.reason === "REFERRAL" ? friendById.get(r.fromUserId ?? "") ?? { name: null } : null,
      source: r.reason === "REFERRAL" && r.note && REF_SOURCES.has(r.note) ? r.note : null,
      shopItem: shopItemOf(r.key, r.note, orderItem),
      achievement: achievementOf(r.key),
    })),
    nextCursor: page.length > limit ? rows[rows.length - 1].id : null,
  });
}));

// GET /me/predictions — the 50 markets I staked in last (cards) + all my stakes in them
router.get("/predictions", asyncHandler(async (req: AuthRequest, res) => {
  const now = new Date();
  const userId = req.userId!;
  const recent = await prisma.stake.groupBy({
    by: ["marketId"],
    where: { userId },
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
    take: 50,
  });
  const ids = recent.map((g) => g.marketId);
  const [stakes, rows] = ids.length
    ? await Promise.all([
      prisma.stake.findMany({
        where: { userId, marketId: { in: ids } },
        orderBy: { createdAt: "desc" },
        select: {
          id: true, amount: true, payout: true, createdAt: true, marketId: true,
          outcome: { select: { id: true, label: true, labelEn: true } },
          market: { select: { slug: true, question: true, questionEn: true, status: true, closesAt: true } },
        },
      }),
      prisma.market.findMany({ where: { id: { in: ids } }, select: { ...MARKET_SELECT, id: true } }),
    ])
    : [[], []];
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  res.json({
    markets: rows.map((r) => marketDto(r, now)),
    stakes: stakes.map(({ marketId: _m, ...s }) => ({
      ...s,
      createdAt: s.createdAt.toISOString(),
      market: { ...s.market, status: effectiveStatus(s.market, now), closesAt: s.market.closesAt.toISOString() },
    })),
  });
}));

/** The user's link code; created on first use (a unique clash is retried with a new code). */
async function ensureRefCode(userId: string): Promise<string> {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { refCode: true } });
  if (me.refCode) return me.refCode;
  for (let i = 0; i < 5; i++) {
    const code = newRefCode();
    try {
      const { count } = await prisma.user.updateMany({ where: { id: userId, refCode: null }, data: { refCode: code } });
      if (count) return code;
      // another request set it first
      return (await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { refCode: true } })).refCode!;
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  throw new Error("ensureRefCode: no free code after 5 tries");
}

// GET /me/referrals — my link code, how many friends, points earned from them
router.get("/referrals", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const code = await ensureRefCode(userId);
  const [count, sum, friends] = await Promise.all([
    prisma.user.count({ where: { referredById: userId } }),
    prisma.pointsEntry.aggregate({ where: { userId, reason: "REFERRAL" }, _sum: { delta: true } }),
    prisma.user.findMany({ where: { referredById: userId }, orderBy: { referredAt: "desc" }, take: 5, select: USER_FACE }),
  ]);
  res.json({ code, count, earned: sum._sum.delta ?? 0, friends: friends.map(publicUser) });
}));

const claimBody = z.object({ code: z.string().refine(isRefCode, "not a referral code") });

// POST /me/referrer {code} — link me to the inviter from the /r/<code> cookie (once, first 7 days)
router.post("/referrer", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = claimBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "code: referral code");
    return;
  }
  const userId = req.userId!;
  const now = new Date();
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, referredById: true, createdAt: true } });
  const inviter = await prisma.user.findUnique({
    where: { refCode: parsed.data.code },
    select: { id: true, bannedAt: true, referredById: true },
  });
  const check = canLinkReferrer(me, inviter, now);
  if (!check.ok) {
    res.json({ linked: false, reason: check.reason });
    return;
  }
  // One transaction: both rows FOR UPDATE in id order, then the check again on what is committed now — two tabs
  // link once, and two users claiming each other at once can't both win (a cycle): the second waits for the first's
  // lock and re-reads its referredById. lockUsers comes before any write (the recount locks the inviter FOR UPDATE).
  const inviterId = inviter!.id;
  const reason = await prisma.$transaction(async (tx) => {
    await lockUsers(tx, [userId, inviterId]);
    const rows = await tx.user.findMany({
      where: { id: { in: [userId, inviterId] } },
      select: { id: true, referredById: true, createdAt: true, bannedAt: true },
    });
    const meNow = rows.find((u) => u.id === userId);
    const again = meNow ? canLinkReferrer(meNow, rows.find((u) => u.id === inviterId) ?? null, now) : { ok: false as const, reason: "unknown" as const };
    if (!again.ok) return again.reason;
    const { count } = await tx.user.updateMany({ where: { id: userId, referredById: null }, data: { referredById: inviterId, referredAt: now } });
    if (!count) return "already" as const;
    // «Рекрутер»: a friend who already has 3+ bonus days counts at once (lib/achievements/on-daily.ts recounts later days)
    await recount(tx, "recruiter", inviterId, now);
    return null;
  });
  res.json(reason ? { linked: false, reason } : { linked: true, reason: null });
}));

// GET /me/counts — numbers for the /me tab badges
router.get("/counts", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const [predictions, subscriptions] = await Promise.all([
    // an OPEN market past closesAt still waits for its result, so OPEN + CLOSED needs no effectiveStatus
    prisma.market.count({ where: { status: { in: ["OPEN", "CLOSED"] }, stakes: { some: { userId } } } }),
    prisma.subscription.count({ where: { userId } }),
  ]);
  res.json({ predictions, subscriptions });
}));

export default router;
