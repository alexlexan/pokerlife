import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { EventStatus } from "../generated/prisma/client";
import { optionalAuth, AuthRequest } from "../middleware/auth";
import { postInclude, toPostDto } from "./posts";
import { festivalTotals, pickFields } from "../lib/aggregates";

const router = Router();

// Fields edited by hand until the admin panel exists (Phase 5)
const FESTIVAL_MANUAL_FIELDS = {
  coverUrl: "string",
  guarantee: "number",
  guaranteeCurrency: "string",
  playersLeft: "int",
} as const;

// GET /festivals?status=UPCOMING
router.get("/", asyncHandler(async (req, res) => {
  const { status } = req.query;

  const festivals = await prisma.festival.findMany({
    where: status ? { status: status as EventStatus } : undefined,
    orderBy: [{ status: "asc" }, { startDate: "asc" }],
    include: {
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
        },
      },
    },
  });

  // prizePool / entries of a series = sum over its events (null when unknown)
  res.json(festivals.map((f) => ({ ...f, ...festivalTotals(f.events) })));
}));

// GET /festivals/:slug — festival with its full schedule, results of its events and its news
router.get("/:slug", optionalAuth, asyncHandler(async (req: AuthRequest, res: Response) => {
  const slug = req.params.slug as string;
  const festival = await prisma.festival.findUnique({
    where: { slug },
    include: { events: { orderBy: [{ startDate: "asc" }, { id: "asc" }] } },
  });
  if (!festival) {
    res.status(404).json({ error: "not_found" });
    return;
  }

  const eventIds = festival.events.map((e) => e.id);
  const [results, posts] = await Promise.all([
    eventIds.length
      ? prisma.playerResult.findMany({
          where: { eventId: { in: eventIds } },
          orderBy: [{ position: { sort: "asc", nulls: "last" } }, { id: "asc" }],
          include: {
            player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true, flagEmoji: true } },
            event: { select: { slug: true } },
          },
        })
      : Promise.resolve([]),
    prisma.post.findMany({
      where: { festivalId: festival.id, published: true },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: postInclude(req.userId),
    }),
  ]);

  // Results come ordered by place; regroup by the schedule's event order (stable, so places stay sorted inside).
  const order = new Map(eventIds.map((id, i) => [id, i]));
  results.sort((a, b) => (order.get(a.eventId!) ?? 0) - (order.get(b.eventId!) ?? 0));

  res.json({
    ...festival,
    ...festivalTotals(festival.events),
    results: results.map(({ event, ...r }) => ({ ...r, eventSlug: event?.slug ?? null })),
    posts: posts.map(toPostDto),
  });
}));

// PATCH /festivals/:slug — manual design fields (internal)
router.patch("/:slug", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const picked = pickFields(req.body ?? {}, FESTIVAL_MANUAL_FIELDS);
  if ("error" in picked) {
    res.status(400).json({ error: picked.error });
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.festival.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    res.status(404).json({ error: "Festival not found" });
    return;
  }
  const festival = await prisma.festival.update({ where: { slug }, data: picked.data });
  res.json(festival);
}));

export default router;
