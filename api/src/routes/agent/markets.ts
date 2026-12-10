// api/src/routes/agent/markets.ts — prediction markets for the newsroom CLI.
// Agents: list/get/create/open/close. Operator only (CLI guard.ts): resolve, void, points adjust/check.
import { Router } from "express";
import { randomUUID } from "crypto";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { HttpError, sendError } from "../../lib/httpError";
import { slugify } from "../../lib/slug";
import { MARKET_SELECT, marketDto } from "../../lib/points/market";
import { settleMarket } from "../../lib/points/settle";
import { applyPoints } from "../../lib/points/ledger";

const router = Router();

const MARKET_STATUSES: string[] = ["DRAFT", "OPEN", "CLOSED", "RESOLVED", "VOID"];
const MAX_OUTCOMES = 50, MAX_QUESTION = 300, MAX_LABEL = 120, MAX_ADJUST = 100_000;

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

// GET /agent/markets?status=DRAFT|OPEN|CLOSED|RESOLVED|VOID — raw status, drafts included
router.get("/markets", asyncHandler(async (req, res) => {
  const status = str(req.query.status);
  if (status && !MARKET_STATUSES.includes(status)) {
    sendError(res, 400, "invalid_status", `status: ${MARKET_STATUSES.join(" | ")}`);
    return;
  }
  const rows = await prisma.market.findMany({
    where: status ? { status: status as never } : {},
    orderBy: { createdAt: "desc" },
    take: 100,
    select: MARKET_SELECT,
  });
  const now = new Date();
  res.json(rows.map((r) => ({ ...marketDto(r, now), rawStatus: r.status })));
}));

router.get("/markets/:slug", asyncHandler(async (req, res) => {
  const r = await prisma.market.findUnique({ where: { slug: req.params.slug as string }, select: MARKET_SELECT });
  if (!r) {
    sendError(res, 404, "not_found", "Market not found");
    return;
  }
  res.json({ ...marketDto(r, new Date()), rawStatus: r.status });
}));

// POST /agent/markets {kind, question, questionEn?, rules?, rulesEn?, festival?, event?, player?, closesAt, createdBy, outcomes:[{label, labelEn?, player?}]}
router.post("/markets", asyncHandler(async (req, res) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const bad = (m: string) => sendError(res, 400, "invalid_body", m);
  const kind = str(b.kind), question = str(b.question), createdBy = str(b.createdBy);
  if (!kind) return bad("kind required");
  if (!question) return bad("question required");
  if (!createdBy) return bad("createdBy required (agent name)");
  const closesAt = typeof b.closesAt === "string" ? new Date(b.closesAt) : null;
  if (question.length > MAX_QUESTION) return bad(`question: at most ${MAX_QUESTION} chars`);
  if (!closesAt || isNaN(closesAt.getTime()) || closesAt <= new Date()) return bad("closesAt: an ISO time in the future");
  const outcomes = Array.isArray(b.outcomes) ? (b.outcomes as Record<string, unknown>[]) : [];
  if (outcomes.length < 2) return bad("at least 2 outcomes");
  const labels = outcomes.map((o) => str(o?.label));
  if (outcomes.length > MAX_OUTCOMES) return bad(`at most ${MAX_OUTCOMES} outcomes`);
  if (labels.some((l) => !l)) return bad("every outcome needs a label");
  if (labels.some((l) => l!.length > MAX_LABEL)) return bad(`outcome label: at most ${MAX_LABEL} chars`);
  if (new Set(labels.map((l) => l!.toLowerCase())).size !== labels.length) return bad("outcome labels must be unique");

  const link = async (model: "festival" | "event" | "player", slug: unknown) => {
    const s = str(slug);
    if (!s) return null;
    const row = await (prisma[model] as { findUnique: (a: unknown) => Promise<{ id: string } | null> }).findUnique({ where: { slug: s }, select: { id: true } });
    if (!row) throw new HttpError(400, "invalid_body", `unknown ${model}: ${s}`);
    return row.id;
  };
  const festivalId = await link("festival", b.festival);
  const eventId = await link("event", b.event);
  const playerId = await link("player", b.player);
  const outcomePlayers: (string | null)[] = [];
  for (const o of outcomes) outcomePlayers.push(await link("player", o.player));

  const base = slugify(question).slice(0, 80) || "market";
  // "leaderboard" is reserved: /predictions/leaderboard is a page, not a market
  const taken = base === "leaderboard" || (await prisma.market.findUnique({ where: { slug: base }, select: { id: true } }));
  const slug = taken ? `${base}-${randomUUID().slice(0, 6)}` : base;
  const data = (slug: string) => ({
    slug, kind, question, questionEn: str(b.questionEn), rules: str(b.rules), rulesEn: str(b.rulesEn),
    festivalId, eventId, playerId, closesAt, createdBy, status: "DRAFT" as const,
    outcomes: { create: outcomes.map((o, i) => ({ label: labels[i]!, labelEn: str(o.labelEn), playerId: outcomePlayers[i], sort: i })) },
  });
  const select = { slug: true, status: true } as const;
  let created;
  try {
    created = await prisma.market.create({ data: data(slug), select });
  } catch (e) {
    // two creates with the same question raced past the findUnique above: retry once with a suffix
    if ((e as { code?: string }).code !== "P2002") throw e;
    created = await prisma.market.create({ data: data(`${base}-${randomUUID().slice(0, 6)}`), select });
  }
  res.status(201).json(created);
}));

/** DRAFT → OPEN (closesAt still ahead), OPEN → CLOSED (early close). */
async function move(slug: string, from: "DRAFT" | "OPEN", to: "OPEN" | "CLOSED") {
  const m = await prisma.market.findUnique({ where: { slug }, select: { id: true, slug: true, status: true, closesAt: true } });
  if (!m) return { status: 404, body: { error: "not_found", message: "Market not found" } };
  if (m.status !== from) return { status: 409, body: { error: "bad_status", message: `Market is ${m.status}, expected ${from}` } };
  if (to === "OPEN" && m.closesAt <= new Date()) return { status: 409, body: { error: "closes_in_past", message: "closesAt is in the past" } };
  // Guarded by the expected status: a concurrent settlement must not be overwritten.
  const moved = await prisma.market.updateMany({ where: { id: m.id, status: from }, data: { status: to } });
  if (moved.count === 0) return { status: 409, body: { error: "bad_status", message: "Market status changed concurrently" } };
  return { status: 200, body: { slug: m.slug, status: to } };
}

router.post("/markets/:slug/open", asyncHandler(async (req, res) => {
  const r = await move(req.params.slug as string, "DRAFT", "OPEN");
  res.status(r.status).json(r.body);
}));
router.post("/markets/:slug/close", asyncHandler(async (req, res) => {
  const r = await move(req.params.slug as string, "OPEN", "CLOSED");
  res.status(r.status).json(r.body);
}));

// POST /agent/markets/:slug/resolve {winner: outcome id | label} — operator (nr-admin)
router.post("/markets/:slug/resolve", asyncHandler(async (req, res) => {
  const winner = str((req.body ?? {}).winner);
  if (!winner) {
    sendError(res, 400, "invalid_body", "winner required (outcome id or label)");
    return;
  }
  res.json(await settleMarket(req.params.slug as string, winner));
}));

// POST /agent/markets/:slug/void — operator: refund everyone
router.post("/markets/:slug/void", asyncHandler(async (req, res) => {
  res.json(await settleMarket(req.params.slug as string, null));
}));

// POST /agent/points/adjust {user: id | email, delta, note} — operator: fixes a wrong settlement
router.post("/points/adjust", asyncHandler(async (req, res) => {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const who = str(b.user), note = str(b.note);
  const delta = b.delta;
  if (!who || !note || typeof delta !== "number" || !Number.isInteger(delta) || delta === 0 || Math.abs(delta) > MAX_ADJUST) {
    sendError(res, 400, "invalid_body", `user, note and a non-zero integer delta (|delta| ≤ ${MAX_ADJUST}) required`);
    return;
  }
  const u = await prisma.user.findFirst({ where: { OR: [{ id: who }, { email: who }] }, select: { id: true } });
  if (!u) {
    sendError(res, 404, "not_found", "User not found");
    return;
  }
  const points = await prisma.$transaction(async (tx) => {
    await applyPoints(tx, { userId: u.id, delta, reason: "ADJUST", key: `adjust:${randomUUID()}`, note });
    return (await tx.user.findUniqueOrThrow({ where: { id: u.id }, select: { points: true } })).points;
  });
  res.json({ userId: u.id, points });
}));

// GET /agent/points/check — users whose cached balance differs from the ledger sum (should be none)
router.get("/points/check", asyncHandler(async (_req, res) => {
  const rows = await prisma.$queryRaw<{ id: string; points: number; ledger: number }[]>`
    SELECT u."id", u."points", COALESCE(SUM(e."delta"), 0)::int AS "ledger"
    FROM "User" u LEFT JOIN "PointsEntry" e ON e."userId" = u."id"
    GROUP BY u."id" HAVING u."points" <> COALESCE(SUM(e."delta"), 0)`;
  res.json({ ok: rows.length === 0, mismatches: rows });
}));

export default router;
