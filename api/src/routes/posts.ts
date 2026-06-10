import { Router } from "express";
import { prisma } from "../lib/prisma";
import { requireAuth, AuthRequest } from "../middleware/auth";
import { PostCategory } from "../generated/prisma/client";

const router = Router();

// GET /posts?category=LIFE&limit=20&cursor=...
router.get("/", async (req, res) => {
  try {
    const { category, limit = "20", cursor, playerId } = req.query;

    const posts = await prisma.post.findMany({
      where: {
        published: true,
        ...(category ? { category: category as PostCategory } : {}),
        ...(playerId ? { playerId: playerId as string } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: Math.min(Number(limit), 50),
      ...(cursor ? { skip: 1, cursor: { id: cursor as string } } : {}),
      include: {
        player: { select: { slug: true, nameEn: true, nameRu: true, photoUrl: true } },
        reactions: { select: { emoji: true, userId: true } },
      },
    });

    res.json(posts);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /posts/:id/reactions — toggle reaction
router.post("/:id/reactions", requireAuth, async (req: AuthRequest, res) => {
  const { emoji } = req.body as { emoji: string };
  const ALLOWED = ["❤️", "🔥", "😂", "👍", "🤔", "😮", "🃏"];

  if (!ALLOWED.includes(emoji)) {
    res.status(400).json({ error: "Invalid emoji" });
    return;
  }

  try {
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
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
