import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { EventStatus } from "../generated/prisma/client";
import { festivalTotals, pickFields } from "../lib/aggregates";

const router = Router();

// Fields edited by hand until the admin panel exists (Phase 5)
const FESTIVAL_MANUAL_FIELDS = {
  coverUrl: "string",
  guarantee: "number",
  guaranteeCurrency: "string",
  playersLeft: "int",
} as const;
const EVENT_SYNC_FIELDS = { prizePool: "number", entries: "int" } as const;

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

// POST /festivals/sync — upsert festival + its events
router.post("/sync", requireSyncSecret, asyncHandler(async (req, res) => {
  const { festival, events } = req.body as {
    festival: {
      slug: string;
      nameEn: string;
      series?: string;
      location?: string;
      country?: string;
      startDate?: string;
      endDate?: string;
      status?: EventStatus;
      coverUrl?: string | null;
      guarantee?: number | null;
      guaranteeCurrency?: string | null;
      playersLeft?: number | null;
    };
    events: Array<{
      slug: string;
      nameEn: string;
      startDate?: string;
      endDate?: string;
      buyIn?: number;
      currency?: string;
      status?: EventStatus;
      prizePool?: number | null;
      entries?: number | null;
    }>;
  };

  if (!festival?.slug || !festival?.nameEn) {
    res.status(400).json({ error: "festival.slug and festival.nameEn required" });
    return;
  }

  const festivalPicked = pickFields(festival as Record<string, unknown>, FESTIVAL_MANUAL_FIELDS);
  if ("error" in festivalPicked) {
    res.status(400).json({ error: `festival.${festivalPicked.error}` });
    return;
  }
  const festivalExtras = festivalPicked.data;

  const fest = await prisma.festival.upsert({
    where: { slug: festival.slug },
    update: {
      nameEn: festival.nameEn,
      series: festival.series ?? null,
      location: festival.location ?? null,
      country: festival.country ?? null,
      startDate: festival.startDate ? new Date(festival.startDate) : null,
      endDate: festival.endDate ? new Date(festival.endDate) : null,
      status: festival.status ?? "UPCOMING",
      ...festivalExtras,
    },
    create: {
      slug: festival.slug,
      nameEn: festival.nameEn,
      series: festival.series ?? null,
      location: festival.location ?? null,
      country: festival.country ?? null,
      startDate: festival.startDate ? new Date(festival.startDate) : null,
      endDate: festival.endDate ? new Date(festival.endDate) : null,
      status: festival.status ?? "UPCOMING",
      ...festivalExtras,
    },
  });

  let upserted = 0;
  if (Array.isArray(events)) {
    for (const ev of events) {
      if (!ev.slug || !ev.nameEn) continue;
      const eventPicked = pickFields(ev as Record<string, unknown>, EVENT_SYNC_FIELDS);
      // A bad optional stat must not drop the whole event: ignore the extras instead.
      const eventExtras = "error" in eventPicked ? {} : eventPicked.data;
      await prisma.event.upsert({
        where: { slug: ev.slug },
        update: {
          nameEn: ev.nameEn,
          festivalId: fest.id,
          startDate: ev.startDate ? new Date(ev.startDate) : null,
          endDate: ev.endDate ? new Date(ev.endDate) : null,
          buyIn: ev.buyIn ?? null,
          currency: ev.currency ?? "USD",
          status: ev.status ?? "UPCOMING",
          country: festival.country ?? null,
          location: festival.location ?? null,
          series: festival.series ?? null,
          ...eventExtras,
        },
        create: {
          slug: ev.slug,
          nameEn: ev.nameEn,
          festivalId: fest.id,
          startDate: ev.startDate ? new Date(ev.startDate) : null,
          endDate: ev.endDate ? new Date(ev.endDate) : null,
          buyIn: ev.buyIn ?? null,
          currency: ev.currency ?? "USD",
          status: ev.status ?? "UPCOMING",
          country: festival.country ?? null,
          location: festival.location ?? null,
          series: festival.series ?? null,
          ...eventExtras,
        },
      });
      upserted++;
    }
  }

  res.json({ festivalId: fest.id, upserted });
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
