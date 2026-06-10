import { Router } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

// GET /streams
router.get("/", async (_req, res) => {
  try {
    const streams = await prisma.stream.findMany({
      orderBy: [{ isLive: "desc" }, { viewerCount: "desc" }],
      include: {
        player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true } },
      },
    });
    res.json(streams);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
