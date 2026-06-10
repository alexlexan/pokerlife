import { Router } from "express";
import { prisma } from "../lib/prisma";
import { EventStatus } from "../generated/prisma/client";

const router = Router();

// GET /events?status=UPCOMING
router.get("/", async (req, res) => {
  try {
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
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /events/:slug
router.get("/:slug", async (req, res) => {
  try {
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
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
