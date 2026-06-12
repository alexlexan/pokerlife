import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { PostCategory } from "../generated/prisma/client";

const router = Router();

const VALID_CATEGORIES = new Set([
  "EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS",
]);

// POST /posts/sync — called by parser service after Notion editing
router.post("/", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const {
    notionPageId,
    tgMessageId,
    tgChannelId,
    playerSlug,
    text,
    category,
    mediaUrls,
  } = req.body as {
    notionPageId: string;
    tgMessageId: string;
    tgChannelId: string;
    playerSlug?: string;
    text?: string;
    category: string;
    mediaUrls: string[];
  };

  if (!notionPageId || !tgMessageId) {
    res.status(400).json({ error: "notionPageId and tgMessageId required" });
    return;
  }

  const safeCategory = VALID_CATEGORIES.has(category)
    ? (category as PostCategory)
    : "LIFE";

  let playerId: string | null = null;
  if (playerSlug) {
    const player = await prisma.player.findUnique({ where: { slug: playerSlug } });
    playerId = player?.id ?? null;
  }

  const post = await prisma.post.upsert({
    where: { slug: `tg-${tgChannelId}-${tgMessageId}` },
    create: {
      slug: `tg-${tgChannelId}-${tgMessageId}`,
      notionPageId,
      tgMessageId,
      tgChannelId,
      playerId,
      category: safeCategory,
      text: text || null,
      mediaUrls: mediaUrls ?? [],
      published: true,
    },
    update: {
      notionPageId,
      playerId,
      category: safeCategory,
      text: text || null,
      mediaUrls: mediaUrls ?? [],
      published: true,
    },
  });

  res.json({ ok: true, postId: post.id });
}));

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-sync-secret"];
  if (!secret || secret !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export default router;
