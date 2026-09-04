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
        },
      },
    },
  });

  res.json(festivals);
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
    };
    events: Array<{
      slug: string;
      nameEn: string;
      startDate?: string;
      endDate?: string;
      buyIn?: number;
      currency?: string;
      status?: EventStatus;
    }>;
  };

  if (!festival?.slug || !festival?.nameEn) {
    res.status(400).json({ error: "festival.slug and festival.nameEn required" });
    return;
  }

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
    },
  });

  let upserted = 0;
  if (Array.isArray(events)) {
    for (const ev of events) {
      if (!ev.slug || !ev.nameEn) continue;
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
        },
      });
      upserted++;
    }
  }

  res.json({ festivalId: fest.id, upserted });
}));

export default router;
