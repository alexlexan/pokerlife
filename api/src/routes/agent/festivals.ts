// api/src/routes/agent/festivals.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parseFields, oneOf } from "../../lib/fields";
import { Prisma } from "../../generated/prisma/client";
import { toUsd } from "../../lib/fx";

const router = Router();
const STATUS = oneOf(["UPCOMING", "ONGOING", "FINISHED"] as const);

const FESTIVAL_NN = ["nameEn", "liveCoverage", "status"];
const FESTIVAL_FIELDS = {
  nameEn: "string", nameRu: "string", series: "string", location: "string", country: "string",
  startDate: "date", endDate: "date", status: STATUS, coverUrl: "string", guarantee: "number",
  guaranteeCurrency: "string", playersLeft: "int", sourceUrl: "string", hendonmobId: "string",
  venue: "string", timezone: "string", tier: oneOf(["WHITELIST", "THRESHOLD", "CIS"] as const), liveCoverage: "bool",
} as const;

const EVENT_FIELDS = {
  externalId: "string", nameEn: "string", nameRu: "string", startDate: "date", endDate: "date",
  buyIn: "number", currency: "string", status: STATUS, prizePool: "number", entries: "int",
  gameType: "string", guarantee: "number", flight: "string", reEntry: "bool",
} as const;

/** parseFields + an IANA check of timezone ("Europe/Minsk"), which the schedule is rendered in. */
function parseFestival(body: Record<string, unknown>) {
  const f = parseFields(body, FESTIVAL_FIELDS, FESTIVAL_NN);
  if ("error" in f) return f;
  const tz = f.data.timezone;
  if (typeof tz === "string") {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
    } catch {
      return { error: `timezone must be an IANA zone like "Europe/Minsk", got ${JSON.stringify(tz)}` };
    }
  }
  return f;
}

/** Adds `prizePoolUsd` when the pool or its currency is written; partial updates fall back to the stored values. */
function withPrizePoolUsd(
  data: Record<string, unknown>,
  existing: { prizePool: number | null; currency: string | null } | null,
): Record<string, unknown> {
  if (data.prizePool === undefined && data.currency === undefined) return data;
  const pool = data.prizePool !== undefined ? (data.prizePool as number | null) : existing?.prizePool ?? null;
  // a new event without a currency gets the column default, USD
  const currency = data.currency !== undefined ? (data.currency as string | null) : existing ? existing.currency : "USD";
  return { ...data, prizePoolUsd: toUsd(pool, currency) };
}

// POST /agent/festivals { festival: {slug, ...}, events?: [{slug, externalId?, ...}] }
router.post("/festivals", asyncHandler(async (req, res) => {
  const { festival, events = [] } = (req.body ?? {}) as { festival?: Record<string, unknown>; events?: Record<string, unknown>[] };
  if (!festival || typeof festival.slug !== "string" || !festival.slug) {
    res.status(400).json({ error: "festival.slug is required" });
    return;
  }
  const f = parseFestival(festival);
  if ("error" in f) {
    res.status(400).json({ error: `festival.${f.error}` });
    return;
  }
  if (!Array.isArray(events)) {
    res.status(400).json({ error: "events must be an array" });
    return;
  }
  const parsedEvents: { slug: string; data: Record<string, unknown> }[] = [];
  for (let i = 0; i < events.length; i++) {
    const e = parseFields(events[i] ?? {}, EVENT_FIELDS, ["nameEn", "status"]);
    if ("error" in e) {
      res.status(400).json({ error: `events[${i}].${e.error}` });
      return;
    }
    if (typeof events[i]?.slug !== "string") {
      res.status(400).json({ error: `events[${i}].slug is required` });
      return;
    }
    parsedEvents.push({ slug: events[i].slug as string, data: e.data });
  }

  const slug = festival.slug;
  const outcome = await prisma.$transaction(async (tx) => {
    // Resolve + validate everything first; writes happen only if all of it passes
    const existing = await tx.festival.findUnique({ where: { slug }, select: { id: true } });
    if (!existing && !f.data.nameEn) return { error: "festival.nameEn is required for a new festival" };
    const plan: { id: string | null; slug: string; data: Record<string, unknown> }[] = [];
    for (const ev of parsedEvents) {
      const sel = { id: true, prizePool: true, currency: true } as const;
      const byExternal = ev.data.externalId
        ? await tx.event.findUnique({ where: { externalId: ev.data.externalId as string }, select: sel })
        : null;
      const found = byExternal ?? (await tx.event.findUnique({ where: { slug: ev.slug }, select: sel }));
      if (!found && !ev.data.nameEn) return { error: `event ${ev.slug}: nameEn is required for a new event` };
      plan.push({ id: found?.id ?? null, slug: ev.slug, data: withPrizePoolUsd(ev.data, found) });
    }

    const fest = existing
      ? await tx.festival.update({ where: { slug }, data: f.data, select: { id: true } })
      : await tx.festival.create({ data: { ...f.data, slug } as Prisma.FestivalUncheckedCreateInput, select: { id: true } });
    for (const ev of plan) {
      const data = { ...ev.data, festivalId: fest.id, series: (f.data.series as string | undefined) ?? undefined };
      if (ev.id) await tx.event.update({ where: { id: ev.id }, data });
      else await tx.event.create({ data: { ...data, slug: ev.slug } as Prisma.EventUncheckedCreateInput });
    }
    return { created: !existing, eventsUpserted: plan.length };
  });
  if ("error" in outcome) {
    res.status(400).json({ error: outcome.error });
    return;
  }
  res.status(outcome.created ? 201 : 200).json({ slug, ...outcome });
}));

// PATCH /agent/festivals/:slug — status, totals, liveCoverage...
router.patch("/festivals/:slug", asyncHandler(async (req, res) => {
  const f = parseFestival(req.body ?? {});
  if ("error" in f) {
    res.status(400).json({ error: f.error });
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.festival.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    res.status(404).json({ error: "Festival not found" });
    return;
  }
  await prisma.festival.update({ where: { slug }, data: f.data });
  res.json({ slug, ok: true });
}));

// GET /agent/festivals?liveCoverage=true — for the orchestrator's live mode
router.get("/festivals", asyncHandler(async (req, res) => {
  const live = req.query.liveCoverage === "true";
  const list = await prisma.festival.findMany({
    where: live ? { liveCoverage: true } : {},
    orderBy: { startDate: "asc" },
    select: { slug: true, nameEn: true, timezone: true, startDate: true, endDate: true, status: true, tier: true, liveCoverage: true, sourceUrl: true, hendonmobId: true },
  });
  res.json(list);
}));

export default router;
