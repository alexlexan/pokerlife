import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { parseCursor, parseLimit } from "../lib/paging";
import { sendError } from "../lib/httpError";

const router = Router();

// POST /stories/sync — called by parser
router.post("/sync", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const { tgMessageId, tgChannelUsername, s3Url, duration, date } = req.body as {
    tgMessageId: string;
    tgChannelUsername: string;
    s3Url: string;
    duration: number | null;
    date: string;
  };

  if (!tgMessageId || !tgChannelUsername || !s3Url || !date) {
    sendError(res, 400, "invalid_body", "tgMessageId, tgChannelUsername, s3Url, date required");
    return;
  }

  const player = await prisma.player.findFirst({
    where: { tgChannel: tgChannelUsername },
  });

  const story = await prisma.story.upsert({
    where: {
      tgChannelUsername_tgMessageId: { tgChannelUsername, tgMessageId },
    },
    create: {
      tgMessageId,
      tgChannelUsername,
      playerId: player?.id ?? null,
      s3Url,
      duration: duration ?? null,
      date: new Date(date),
    },
    update: { s3Url },
  });

  res.json({ ok: true, id: story.id });
}));

// GET /stories?limit=30&cursor=&player=<slug>
router.get("/", asyncHandler(async (req: Request, res: Response) => {
  const { player } = req.query;
  const cursor = parseCursor(req.query.cursor);

  const stories = await prisma.story.findMany({
    where: typeof player === "string" && player ? { player: { slug: player } } : undefined,
    orderBy: [{ date: "desc" }, { id: "desc" }],
    take: parseLimit(req.query.limit, 30, 100),
    ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
    include: {
      player: {
        select: { slug: true, nameEn: true, nameRu: true, photoUrl: true },
      },
    },
  });

  res.json(stories);
}));

export default router;
