import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { EventStatus } from "../generated/prisma/client";
import { oneOf, parseLimit } from "../lib/paging";
import { sendError } from "../lib/httpError";

const router = Router();

// GET /events?status=UPCOMING&limit=50 — events with their top 3
router.get("/", asyncHandler(async (req, res) => {
  const status = oneOf(req.query.status, Object.values(EventStatus));
  if (req.query.status !== undefined && !status) {
    sendError(res, 400, "invalid_query", "status must be one of " + Object.values(EventStatus).join(", "));
    return;
  }

  const events = await prisma.event.findMany({
    where: status ? { status } : undefined,
    orderBy: [{ status: "asc" }, { startDate: "desc" }, { id: "asc" }],
    take: parseLimit(req.query.limit, 50, 100),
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

  res.json(event);
}));

export default router;
