import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { EventStatus } from "../generated/prisma/client";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  if (req.headers["x-sync-secret"] !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// POST /events/sync
router.post("/sync", requireSyncSecret, asyncHandler(async (req, res) => {
  const { events } = req.body as {
    events: Array<{
      slug: string;
      nameEn: string;
      series?: string;
      location?: string;
      country?: string;
      startDate?: string;
      endDate?: string;
      buyIn?: number;
      currency?: string;
      status?: EventStatus;
    }>;
  };

  if (!Array.isArray(events) || events.length === 0) {
    res.status(400).json({ error: "events array required" });
    return;
  }

  let upserted = 0;
  for (const ev of events) {
    await prisma.event.upsert({
      where: { slug: ev.slug },
      update: {
        nameEn: ev.nameEn,
        series: ev.series ?? null,
        location: ev.location ?? null,
        country: ev.country ?? null,
        startDate: ev.startDate ? new Date(ev.startDate) : null,
        endDate: ev.endDate ? new Date(ev.endDate) : null,
        buyIn: ev.buyIn ?? null,
        currency: ev.currency ?? "USD",
        status: ev.status ?? "UPCOMING",
      },
      create: {
        slug: ev.slug,
        nameEn: ev.nameEn,
        series: ev.series ?? null,
        location: ev.location ?? null,
        country: ev.country ?? null,
        startDate: ev.startDate ? new Date(ev.startDate) : null,
        endDate: ev.endDate ? new Date(ev.endDate) : null,
        buyIn: ev.buyIn ?? null,
        currency: ev.currency ?? "USD",
        status: ev.status ?? "UPCOMING",
      },
    });
    upserted++;
  }

  res.json({ upserted });
}));

// GET /events?status=UPCOMING
router.get("/", asyncHandler(async (req, res) => {
  const { status } = req.query;

  const events = await prisma.event.findMany({
    where: status ? { status: status as EventStatus } : undefined,
    orderBy: [{ status: "asc" }, { startDate: "desc" }],
    include: {
      results: {
        take: 3,
        orderBy: { position: "asc" },
        include: {
          player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true } },
        },
      },
    },
  });

  res.json(events);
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
    res.status(404).json({ error: "Event not found" });
    return;
  }

  res.json(event);
}));

export default router;
