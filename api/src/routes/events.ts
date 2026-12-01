import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { EventStatus } from "../generated/prisma/client";

const VALID_EVENT_STATUSES = new Set(["UPCOMING", "ONGOING", "FINISHED"]);

const router = Router();

// GET /events?status=UPCOMING
router.get("/", asyncHandler(async (req, res) => {
  const { status } = req.query;

  const events = await prisma.event.findMany({
    where: status && VALID_EVENT_STATUSES.has(status as string)
      ? { status: status as EventStatus }
      : undefined,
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
