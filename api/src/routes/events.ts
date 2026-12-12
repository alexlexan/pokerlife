import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { EventStatus, Prisma } from "../generated/prisma/client";
import { oneOf, parseLimit } from "../lib/paging";
import { sendError } from "../lib/httpError";
import { phase, phaseOrderSql, phaseSql, type Phase } from "../lib/phase";

const router = Router();

/** Slack around «now» for the date pre-filter: a venue day can start up to ±14 h from UTC — two days covers it. */
const WINDOW_SLACK_MS = 2 * 86_400_000;

/**
 * A cheap superset of the rows that can be in `status`, on the indexed `startDate` (Event_startDate_idx), so the
 * exact per-row phase (time zones, date-only values) is computed only for rows near the window, not for every event.
 * A row without startDate keeps its stored status, so it always passes.
 */
function phaseWindowSql(status: Phase, now: Date): Prisma.Sql {
  const lo = new Date(now.getTime() - WINDOW_SLACK_MS);
  const hi = new Date(now.getTime() + WINDOW_SLACK_MS);
  const end = Prisma.raw(`COALESCE(e."endDate", e."startDate")`);
  if (status === "UPCOMING") return Prisma.sql`(e."startDate" IS NULL OR e."startDate" >= ${lo})`;
  if (status === "ONGOING") return Prisma.sql`(e."startDate" IS NULL OR (e."startDate" <= ${hi} AND ${end} >= ${lo}))`;
  return Prisma.sql`(e."startDate" IS NULL OR e."startDate" <= ${hi})`;
}

// GET /events?status=UPCOMING&limit=50 — events with their top 3; status derived from the dates in the zone of the
// event's festival (lib/phase.ts), grouped by phase (UPCOMING, ONGOING, FINISHED): past events newest first, the
// rest soonest first (phaseOrderSql)
router.get("/", asyncHandler(async (req, res) => {
  const status = oneOf(req.query.status, Object.values(EventStatus));
  if (req.query.status !== undefined && !status) {
    sendError(res, 400, "invalid_query", "status must be one of " + Object.values(EventStatus).join(", "));
    return;
  }

  const now = new Date();
  const page = await prisma.$queryRaw<{ id: string; phase: Phase }[]>`
    SELECT id, phase FROM (
      SELECT e.id, e."startDate", ${phaseSql("e", Prisma.sql`f."timezone"`, now)} AS phase
      FROM "Event" e LEFT JOIN "Festival" f ON f.id = e."festivalId"
      ${status ? Prisma.sql`WHERE ${phaseWindowSql(status, now)}` : Prisma.empty}
      OFFSET 0 -- computed once per row: without the fence the WHERE below repeats the phase expression
    ) x
    ${status ? Prisma.sql`WHERE phase = ${status}` : Prisma.empty}
    ORDER BY ${phaseOrderSql(Prisma.raw("phase"), Prisma.raw(`"startDate"`))}
    LIMIT ${parseLimit(req.query.limit, 50, 100)}`;
  if (page.length === 0) {
    res.json([]);
    return;
  }
  const rows = await prisma.event.findMany({ where: { id: { in: page.map((r) => r.id) } } });
  const byId = new Map(rows.map((e) => [e.id, e]));
  const events = page.flatMap(({ id, phase: p }) => {
    const e = byId.get(id);
    return e ? [{ ...e, status: p }] : [];
  });
  // podiums of all listed events in one query (no per-event subquery)
  const podium = events.length
    ? await prisma.playerResult.findMany({
        where: { eventId: { in: events.map((e) => e.id) }, position: { gte: 1, lte: 3 } },
        orderBy: [{ position: "asc" }, { id: "asc" }],
        include: { player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true } } },
      })
    : [];
  const byEvent = new Map<string, typeof podium>();
  for (const r of podium) byEvent.set(r.eventId!, [...(byEvent.get(r.eventId!) ?? []), r]);

  res.json(events.map((e) => ({ ...e, results: (byEvent.get(e.id) ?? []).slice(0, 3) })));
}));

// GET /events/:slug
router.get("/:slug", asyncHandler(async (req, res) => {
  const event = await prisma.event.findUnique({
    where: { slug: req.params.slug },
    include: {
      festival: { select: { timezone: true } },
      results: {
        orderBy: { position: "asc" },
        include: {
          player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true } },
        },
      },
    },
  });

  if (!event) {
    sendError(res, 404, "not_found", "Event not found");
    return;
  }

  const { festival, ...row } = event;
  res.json({ ...row, status: phase(row, festival?.timezone, new Date()) });
}));

export default router;
