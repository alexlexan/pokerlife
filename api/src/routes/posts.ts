import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { PostCategory } from "../generated/prisma/client";

const VALID_CATEGORIES = new Set<string>([
  "EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS",
]);

const router = Router();

// GET /posts?category=LIFE&limit=20&cursor=...
router.get("/", asyncHandler(async (req, res) => {
  const { category, limit = "20", cursor, playerId } = req.query;

  const take = Math.max(1, Math.min(parseInt(String(limit), 10) || 20, 50));
  const safeCategory = category && VALID_CATEGORIES.has(category as string)
    ? (category as PostCategory)
    : undefined;

  const posts = await prisma.post.findMany({
    where: {
      published: true,
      ...(safeCategory ? { category: safeCategory } : {}),
      ...(playerId ? { playerId: playerId as string } : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    ...(cursor ? { skip: 1, cursor: { id: cursor as string } } : {}),
    include: {
      player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true } },
      mediaSource: { select: { slug: true, name: true, avatarUrl: true } },
      reactions: { select: { emoji: true, userId: true } },
    },
  });

  res.json(posts);
}));

// POST /posts/:id/reactions — toggle reaction
router.post("/:id/reactions", requireAuth, asyncHandler(async (req: AuthRequest, res) => {
  const { emoji } = req.body as { emoji: string };
  const ALLOWED = ["❤️", "🔥", "😂", "👍", "🤔", "😮", "🃏"];

  if (!ALLOWED.includes(emoji)) {
    res.status(400).json({ error: "Invalid emoji" });
    return;
  }

  const existing = await prisma.reaction.findUnique({
    where: {
      postId_userId_emoji: {
        postId: req.params.id as string,
        userId: req.userId!,
        emoji,
      },
    },
  });

  if (existing) {
    await prisma.reaction.delete({ where: { id: existing.id } });
    res.json({ action: "removed" });
  } else {
    await prisma.reaction.create({
      data: { postId: req.params.id as string, userId: req.userId!, emoji },
    });
    res.json({ action: "added" });
  }
}));

export default router;
