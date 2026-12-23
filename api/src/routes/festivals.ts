import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { EventStatus, Prisma } from "../generated/prisma/client";
import { postSummarySelect, toPostSummary } from "../lib/postDto";
import { festivalGuaranteeUsd, festivalTotals } from "../lib/aggregates";
import { parseFields } from "../lib/fields";
import { oneOf, parseCursor, parseLimit } from "../lib/paging";
import { SITEMAP_CACHE_CONTROL, SITEMAP_SLUGS_MAX } from "../lib/sitemap";
import { sendError } from "../lib/httpError";
import { festivalPageTags, revalidateWeb } from "../lib/revalidate";
import { seriesMatches, seriesWindow } from "../lib/festivalSeries";
import { phase, phaseOrderSql, phaseSql, seriesDays, withPhase, type Phase } from "../lib/phase";

const router = Router();

// Fields edited by hand until the admin panel exists (Phase 5)
const FESTIVAL_MANUAL_FIELDS = {
  coverUrl: "string",
  guarantee: "number",
  guaranteeCurrency: "currency",
  playersLeft: "int",
} as const;

/**
 * Festival columns of the public endpoints. Internal ones stay out: tier and liveCoverage (newsroom
 * selection), hendonmobId (data desk) — agents read them via /agent/festivals. sourceUrl stays: the
 * festival hero links «Сайт серии».
 */
const FESTIVAL_PUBLIC_SELECT = {
  id: true,
  slug: true,
  nameEn: true,
  nameRu: true,
  series: true,
  location: true,
  country: true,
  startDate: true,
  endDate: true,
  status: true,
  coverUrl: true,
  guarantee: true,
  guaranteeCurrency: true,
  playersLeft: true,
  sourceUrl: true,
  venue: true,
  timezone: true,
  createdAt: true,
  updatedAt: true,
} as const;

// GET /festivals?status=UPCOMING&limit=50 — status derived from the dates (lib/phase.ts): grouped by phase
// (UPCOMING, ONGOING, FINISHED), past festivals newest first, the rest soonest first (phaseOrderSql)
router.get("/", asyncHandler(async (req, res) => {
  const status = oneOf(req.query.status, Object.values(EventStatus));
  if (req.query.status !== undefined && !status) {
    sendError(res, 400, "invalid_query", "status must be one of " + Object.values(EventStatus).join(", "));
    return;
  }

  const now = new Date();
  const take = parseLimit(req.query.limit, 50, 100);
  // the page is picked in SQL by the computed phase, so a filter never thins out a limited page
  const page = await prisma.$queryRaw<{ id: string; phase: Phase }[]>`
    SELECT id, phase FROM (
      SELECT f.id, f."startDate", ${phaseSql("f", Prisma.sql`f."timezone"`, now)} AS phase FROM "Festival" f
      OFFSET 0 -- computed once per row: without the fence the WHERE below repeats the phase expression
    ) x
    ${status ? Prisma.sql`WHERE phase = ${status}` : Prisma.empty}
    ORDER BY ${phaseOrderSql(Prisma.raw("phase"), Prisma.raw(`"startDate"`))}
    LIMIT ${take}`;
  if (page.length === 0) {
    res.json([]);
    return;
  }

  const festivals = await prisma.festival.findMany({
    where: { id: { in: page.map((r) => r.id) } },
    select: {
      ...FESTIVAL_PUBLIC_SELECT,
      events: {
        orderBy: { startDate: "asc" },
        select: {
          id: true,
          slug: true,
          nameEn: true,
          startDate: true,
          endDate: true,
          buyIn: true,
          currency: true,
          status: true,
          prizePool: true,
          entries: true,
          guarantee: true,
        },
      },
    },
  });
  const byId = new Map(festivals.map((f) => [f.id, f]));

  // prizePool / entries of a series = sum over its events (null when unknown)
  res.json(
    page.flatMap(({ id, phase: p }) => {
      const f = byId.get(id);
      if (!f) return [];
      return [{
        ...f,
        status: p,
        ...seriesDays({ ...f, status: p }, f.timezone, now),
        events: f.events.map((e) => withPhase(e, f.timezone, now)),
        ...festivalTotals(f.events),
        guaranteeUsd: festivalGuaranteeUsd(f),
      }];
    }),
  );
}));

/** Places per event inline on the festival page; the full table comes from …/events/:eventSlug/results. */
const EVENT_RESULTS_PREVIEW = 20;
/** Live results of our players within a festival's dates, before the series-name match (lib/festivalSeries.ts). */
const SERIES_RESULTS_SCAN = 2000;
const festivalResultInclude = {
  player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true } },
  event: { select: { slug: true } },
} as const;

// GET /festivals/sitemap — every festival's slug for the web sitemap (registered before /:slug)
router.get("/sitemap", asyncHandler(async (_req, res) => {
  const festivals = await prisma.festival.findMany({
    orderBy: { id: "asc" },
    take: SITEMAP_SLUGS_MAX,
    select: { slug: true, updatedAt: true, coverUrl: true },
  });
  res.setHeader("Cache-Control", SITEMAP_CACHE_CONTROL);
  res.json(festivals);
}));

// GET /festivals/:slug — festival with its full schedule, the top of each event's results and its news
router.get("/:slug", asyncHandler(async (req: Request, res: Response) => {
  const slug = req.params.slug as string;
  const festival = await prisma.festival.findUnique({
    where: { slug },
    select: { ...FESTIVAL_PUBLIC_SELECT, videos: true, events: { orderBy: [{ startDate: "asc" }, { id: "asc" }] } },
  });
  if (!festival) {
    sendError(res, 404, "not_found", "Festival not found");
    return;
  }

  const eventIds = festival.events.map((e) => e.id);
  // the first EVENT_RESULTS_PREVIEW rows of each event by place, picked in one query
  const topIds = eventIds.length
    ? await prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM (
          SELECT id, ROW_NUMBER() OVER (PARTITION BY "eventId" ORDER BY "position" ASC NULLS LAST, id ASC) AS n
          FROM "PlayerResult" WHERE "eventId" IN (${Prisma.join(eventIds)})
        ) ranked WHERE n <= ${EVENT_RESULTS_PREVIEW}`
    : [];
  const lastEventStart = festival.events.reduce<Date | null>((m, e) => (e.startDate && (!m || e.startDate > m) ? e.startDate : m), null);
  const window = seriesWindow(festival, lastEventStart);
  const [results, counts, posts, inWindow] = await Promise.all([
    topIds.length
      ? prisma.playerResult.findMany({
          where: { id: { in: topIds.map((r) => r.id) } },
          orderBy: [{ position: { sort: "asc", nulls: "last" } }, { id: "asc" }],
          include: festivalResultInclude,
        })
      : Promise.resolve([]),
    eventIds.length
      ? prisma.playerResult.groupBy({ by: ["eventId"], where: { eventId: { in: eventIds } }, _count: { _all: true } })
      : Promise.resolve([]),
    prisma.post.findMany({
      where: { festivalId: festival.id, published: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      select: postSummarySelect,
    }),
    // not linked to a schedule row: matched to the series by Hendon Mob series name + dates
    window
      ? prisma.playerResult.findMany({
          where: { eventId: null, online: false, date: { gte: window.from, lte: window.to } },
          orderBy: [{ date: "asc" }, { position: { sort: "asc", nulls: "last" } }, { id: "asc" }],
          take: SERIES_RESULTS_SCAN,
          include: festivalResultInclude,
        })
      : Promise.resolve([]),
  ]);
  const seriesResults = inWindow.filter((r) => seriesMatches(r.seriesName, festival));

  // Results come ordered by place; regroup by the schedule's event order (stable, so places stay sorted inside).
  const order = new Map(eventIds.map((id, i) => [id, i]));
  results.sort((a, b) => (order.get(a.eventId!) ?? 0) - (order.get(b.eventId!) ?? 0));
  const totals = new Map(counts.map((c) => [c.eventId, c._count._all]));

  const now = new Date();
  const tz = festival.timezone;
  const status = phase(festival, tz, now);
  res.json({
    ...festival,
    status,
    ...seriesDays({ ...festival, status }, tz, now),
    ...festivalTotals(festival.events),
    guaranteeUsd: festivalGuaranteeUsd(festival),
    events: festival.events.map((e) => ({ ...withPhase(e, tz, now), resultsTotal: totals.get(e.id) ?? 0 })),
    results: results.map(({ event, ...r }) => ({ ...r, eventSlug: event?.slug ?? null })),
    seriesResults: seriesResults.map(({ event: _e, ...r }) => ({ ...r, eventSlug: null })),
    posts: posts.map((p) => toPostSummary(p)),
  });
}));

// GET /festivals/:slug/events/:eventSlug/results?cursor=<id>&limit=100 — an event's full table, by place
router.get("/:slug/events/:eventSlug/results", asyncHandler(async (req, res) => {
  const event = await prisma.event.findFirst({
    where: { slug: req.params.eventSlug as string, festival: { slug: req.params.slug as string } },
    select: { id: true },
  });
  if (!event) {
    sendError(res, 404, "not_found", "Festival not found");
    return;
  }
  const cursor = parseCursor(req.query.cursor);
  const results = await prisma.playerResult.findMany({
    where: { eventId: event.id },
    orderBy: [{ position: { sort: "asc", nulls: "last" } }, { id: "asc" }],
    take: parseLimit(req.query.limit, 100, 500),
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    include: festivalResultInclude,
  });
  res.json(results.map(({ event: ev, ...r }) => ({ ...r, eventSlug: ev?.slug ?? null })));
}));

// PATCH /festivals/:slug — manual design fields (internal)
router.patch("/:slug", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const picked = parseFields(req.body ?? {}, FESTIVAL_MANUAL_FIELDS);
  if ("error" in picked) {
    sendError(res, 400, "invalid_body", picked.error);
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.festival.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Festival not found");
    return;
  }
  const festival = await prisma.festival.update({ where: { slug }, data: picked.data as Prisma.FestivalUpdateInput });
  void revalidateWeb(festivalPageTags(slug));
  res.json(festival);
}));

export default router;
