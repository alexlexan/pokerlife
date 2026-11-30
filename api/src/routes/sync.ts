import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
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
    mediaSourceSlug,
    text,
    textEn,
    category,
    mediaUrls,
    date,
  } = req.body as {
    notionPageId: string;
    tgMessageId: string;
    tgChannelId: string;
    playerSlug?: string;
    mediaSourceSlug?: string;
    text?: string;
    /** English translation; omitted → keep whatever is stored */
    textEn?: string | null;
    category: string;
    mediaUrls: string[];
    /** Original Telegram message date — keeps the feed in real order */
    date?: string;
  };

  if (!notionPageId || !tgMessageId) {
    res.status(400).json({ error: "notionPageId and tgMessageId required" });
    return;
  }

  const safeCategory = VALID_CATEGORIES.has(category)
    ? (category as PostCategory)
    : "LIFE";

  const playerConnect = playerSlug
    ? { player: { connect: { slug: playerSlug } } }
    : {};

  const mediaSourceConnect = mediaSourceSlug
    ? { mediaSource: { connect: { slug: mediaSourceSlug } } }
    : {};

  // undefined = not sent (leave as is), "" / null = clear
  const textEnData = textEn === undefined ? {} : { textEn: textEn || null };

  const post = await prisma.post.upsert({
    where: { slug: `tg-${tgChannelId}-${tgMessageId}` },
    create: {
      slug: `tg-${tgChannelId}-${tgMessageId}`,
      notionPageId,
      tgMessageId,
      tgChannelId,
      category: safeCategory,
      text: text || null,
      ...textEnData,
      mediaUrls: mediaUrls ?? [],
      published: true,
      ...(date && !Number.isNaN(Date.parse(date)) ? { createdAt: new Date(date) } : {}),
      ...playerConnect,
      ...mediaSourceConnect,
    },
    update: {
      notionPageId,
      category: safeCategory,
      text: text || null,
      ...textEnData,
      mediaUrls: mediaUrls ?? [],
      published: true,
      ...playerConnect,
      ...mediaSourceConnect,
    },
  });

  res.json({ ok: true, postId: post.id });
}));

export default router;
