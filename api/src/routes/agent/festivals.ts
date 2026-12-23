// api/src/routes/agent/festivals.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parseFields, oneOf } from "../../lib/fields";
import { Prisma } from "../../generated/prisma/client";
import { toUsd } from "../../lib/fx";
import { changedFields, duplicateEventError, matchConflictError, matchEvents } from "../../lib/bulkSync";
import { sendError } from "../../lib/httpError";
import { festivalPageTags, revalidateWeb } from "../../lib/revalidate";
import { canonicalTimezone, withPhase } from "../../lib/phase";
import { youtubeVideoId } from "../../lib/youtubeVideoId";
import { FESTIVAL_SKIP_KEY, festivalSkipReason, festivalStem, parseSkipList } from "../../lib/festivalSkip";

const router = Router();
const STATUS = oneOf(["UPCOMING", "ONGOING", "FINISHED"] as const);

// `status` is optional everywhere: it is derived from the dates (lib/phase.ts); the stored value (default UPCOMING)
// only matters for a series without startDate
const FESTIVAL_NN = ["nameEn", "liveCoverage", "status"];
const FESTIVAL_FIELDS = {
  nameEn: "string", nameRu: "string", series: "string", location: "string", country: "string",
  startDate: "date", endDate: "date", status: STATUS, coverUrl: "mediaUrl", guarantee: "number",
  guaranteeCurrency: "currency", playersLeft: "int", sourceUrl: "string", hendonmobId: "string",
  venue: "string", timezone: "string", tier: oneOf(["WHITELIST", "THRESHOLD", "CIS", "CALENDAR"] as const), liveCoverage: "bool",
  videos: "strings",
} as const;

const EVENT_FIELDS = {
  externalId: "string", nameEn: "string", nameRu: "string", startDate: "date", endDate: "date",
  buyIn: "number", currency: "currency", status: STATUS, prizePool: "number", entries: "int",
  gameType: "string", guarantee: "number", flight: "string", reEntry: "bool",
} as const;

/** Everything a sync may write, so unchanged events can be skipped. */
const EVENT_SELECT = {
  id: true, slug: true, festivalId: true, series: true, prizePoolUsd: true,
  ...Object.fromEntries(Object.keys(EVENT_FIELDS).map((k) => [k, true])),
} as { [K in keyof typeof EVENT_FIELDS | "id" | "slug" | "festivalId" | "series" | "prizePoolUsd"]: true };

/**
 * parseFields + an IANA check of timezone ("Europe/Minsk"), which the schedule is rendered in and the status derived
 * in (lib/phase.ts, also in SQL); the canonical name is stored. Offsets ("+03:00") are refused although Intl takes
 * them: Postgres reads them POSIX-style, sign inverted. `videos` takes YouTube links or ids and stores unique ids.
 */
function parseFestival(body: Record<string, unknown>) {
  const f = parseFields(body, FESTIVAL_FIELDS, FESTIVAL_NN);
  if ("error" in f) return f;
  const tz = f.data.timezone;
  if (typeof tz === "string") {
    const canonical = canonicalTimezone(tz);
    if (!canonical) return { error: `timezone must be an IANA zone like "Europe/Minsk", got ${JSON.stringify(tz)}` };
    f.data.timezone = canonical;
  }
  if (f.data.videos) {
    const ids: string[] = [];
    for (const v of f.data.videos as string[]) {
      const id = youtubeVideoId(v);
      if (!id) return { error: `videos must be YouTube video links or ids, got ${JSON.stringify(v)}` };
      if (!ids.includes(id)) ids.push(id);
    }
    f.data.videos = ids;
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
    sendError(res, 400, "invalid_body", "festival.slug is required");
    return;
  }
  const f = parseFestival(festival);
  if ("error" in f) {
    sendError(res, 400, "invalid_body", `festival.${f.error}`);
    return;
  }
  if (!Array.isArray(events)) {
    sendError(res, 400, "invalid_body", "events must be an array");
    return;
  }
  const parsedEvents: { slug: string; data: Record<string, unknown> }[] = [];
  for (let i = 0; i < events.length; i++) {
    const e = parseFields(events[i] ?? {}, EVENT_FIELDS, ["nameEn", "status"]);
    if ("error" in e) {
      sendError(res, 400, "invalid_body", `events[${i}].${e.error}`);
      return;
    }
    if (typeof events[i]?.slug !== "string") {
      sendError(res, 400, "invalid_body", `events[${i}].slug is required`);
      return;
    }
    parsedEvents.push({ slug: events[i].slug as string, data: e.data });
  }

  const incoming = parsedEvents.map((e) => ({ slug: e.slug, externalId: e.data.externalId as string | null | undefined }));
  const duplicate = duplicateEventError(incoming);
  if (duplicate) {
    sendError(res, 400, "invalid_body", duplicate);
    return;
  }

  const slug = festival.slug;
  const externalIds = parsedEvents.map((e) => e.data.externalId).filter((x): x is string => typeof x === "string");
  const outcome = await prisma.$transaction(async (tx) => {
    // Resolve + validate everything first (one query per table); writes happen only if all of it passes
    const existing = await tx.festival.findUnique({ where: { slug } });
    if (!existing && !f.data.nameEn) return { error: "festival.nameEn is required for a new festival" };
    if (!existing) {
      const skipRow = await tx.config.findUnique({ where: { key: FESTIVAL_SKIP_KEY } });
      const skipped = festivalSkipReason(slug, f.data.nameEn as string, parseSkipList(skipRow?.value));
      if (skipped) return { error: skipped, code: "skipped" as const };
    }
    const rows = parsedEvents.length
      ? await tx.event.findMany({
          where: { OR: [{ externalId: { in: externalIds } }, { slug: { in: parsedEvents.map((e) => e.slug) } }] },
          select: EVENT_SELECT,
        })
      : [];
    const matched = matchEvents(incoming, rows);
    const conflict = matchConflictError(incoming, matched);
    if (conflict) return { error: conflict };
    for (let i = 0; i < parsedEvents.length; i++) {
      if (!matched[i] && !parsedEvents[i].data.nameEn) return { error: `event ${parsedEvents[i].slug}: nameEn is required for a new event` };
    }

    let festivalId: string;
    if (!existing) {
      festivalId = (await tx.festival.create({ data: { ...f.data, slug } as Prisma.FestivalUncheckedCreateInput, select: { id: true } })).id;
    } else {
      festivalId = existing.id;
      const changed = changedFields(f.data, existing);
      if (Object.keys(changed).length) await tx.festival.update({ where: { id: existing.id }, data: changed });
    }

    const series = (f.data.series as string | undefined) ?? undefined;
    const creates: Prisma.EventCreateManyInput[] = [];
    let updated = 0;
    for (let i = 0; i < parsedEvents.length; i++) {
      const row = matched[i];
      const data = { ...withPrizePoolUsd(parsedEvents[i].data, row), festivalId, series };
      if (!row) {
        creates.push({ ...data, slug: parsedEvents[i].slug } as Prisma.EventCreateManyInput);
        continue;
      }
      const changed = changedFields(data, row);
      if (!Object.keys(changed).length) continue;
      await tx.event.update({ where: { id: row.id }, data: changed });
      updated++;
    }
    if (creates.length) await tx.event.createMany({ data: creates });
    return { created: !existing, eventsUpserted: parsedEvents.length, eventsCreated: creates.length, eventsUpdated: updated };
  }, { timeout: 20_000, maxWait: 5_000 });
  if ("error" in outcome) {
    // 422 skipped: the series is out of the calendar by the owner's decision — not a malformed request
    if ("code" in outcome && outcome.code === "skipped") sendError(res, 422, "skipped", outcome.error);
    else sendError(res, 400, "invalid_body", outcome.error ?? "invalid request");
    return;
  }
  void revalidateWeb(festivalPageTags(slug));
  res.status(outcome.created ? 201 : 200).json({ slug, ...outcome });
}));

// PATCH /agent/festivals/:slug — totals, liveCoverage... (`status` is derived from the dates; the stored value is
// only an override for a series without dates)
router.patch("/festivals/:slug", asyncHandler(async (req, res) => {
  const f = parseFestival(req.body ?? {});
  if ("error" in f) {
    sendError(res, 400, "invalid_body", f.error);
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.festival.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Festival not found");
    return;
  }
  await prisma.festival.update({ where: { slug }, data: f.data });
  void revalidateWeb(festivalPageTags(slug));
  res.json({ slug, ok: true });
}));

// DELETE /agent/festivals/:slug — operator only (`nr-admin festivals remove`): drops a series added by mistake, with its
// schedule. Refused once the series has results, posts or markets — those are history, not a mistake to undo.
router.delete("/festivals/:slug", asyncHandler(async (req, res) => {
  const slug = req.params.slug as string;
  const f = await prisma.festival.findUnique({
    where: { slug },
    select: { id: true, _count: { select: { posts: true, events: true, markets: true } } },
  });
  if (!f) {
    sendError(res, 404, "not_found", "Festival not found");
    return;
  }
  const results = await prisma.playerResult.count({ where: { event: { festivalId: f.id } } });
  if (results > 0 || f._count.posts > 0 || f._count.markets > 0) {
    sendError(res, 409, "conflict", `festival has ${results} results, ${f._count.posts} posts and ${f._count.markets} markets: not removed`);
    return;
  }
  // ?skip=true (`festivals remove --skip`): out of the calendar by the owner's decision — no edition of the series
  // may be added again (lib/festivalSkip.ts); without it the series was only added by mistake (a wrong slug)
  const skip = req.query.skip === "true";
  await prisma.$transaction(async (tx) => {
    await tx.event.deleteMany({ where: { festivalId: f.id } });
    await tx.festival.delete({ where: { id: f.id } });
    if (skip) {
      const row = await tx.config.findUnique({ where: { key: FESTIVAL_SKIP_KEY } });
      const list = parseSkipList(row?.value);
      const stem = festivalStem(slug);
      if (!list.includes(stem)) {
        const value = [...list, stem].join(",");
        await tx.config.upsert({ where: { key: FESTIVAL_SKIP_KEY }, create: { key: FESTIVAL_SKIP_KEY, value }, update: { value } });
      }
    }
  });
  void revalidateWeb(festivalPageTags(slug));
  res.json({ slug, removed: true, events: f._count.events, ...(skip ? { skipped: festivalStem(slug) } : {}) });
}));

// GET /agent/festivals?liveCoverage=true — for the orchestrator's live mode
router.get("/festivals", asyncHandler(async (req, res) => {
  const live = req.query.liveCoverage === "true";
  const list = await prisma.festival.findMany({
    where: live ? { liveCoverage: true } : {},
    orderBy: { startDate: "asc" },
    select: {
      slug: true, nameEn: true, nameRu: true, series: true, timezone: true, startDate: true, endDate: true, status: true, tier: true,
      liveCoverage: true, videos: true, sourceUrl: true, hendonmobId: true, coverUrl: true, guarantee: true, guaranteeCurrency: true,
      venue: true, location: true, country: true,
    },
  });
  // status as the site shows it (derived from the dates in the venue zone); the stored column only for undated series
  const now = new Date();
  res.json(list.map((f) => withPhase(f, f.timezone, now)));
}));

export default router;
