import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";

const router = Router();

// GET /config/:key
router.get("/:key", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const record = await prisma.config.findUnique({
    where: { key: req.params.key as string },
  });
  if (!record) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ key: record.key, value: record.value });
}));

// PUT /config/:key   body: { value: string }
router.put("/:key", requireSyncSecret, asyncHandler(async (req: Request, res: Response) => {
  const { value } = req.body as { value: string };
  if (typeof value !== "string") {
    res.status(400).json({ error: "value must be a string" });
    return;
  }
  await prisma.config.upsert({
    where: { key: req.params.key as string },
    create: { key: req.params.key as string, value },
    update: { value },
  });
  res.json({ ok: true });
}));

export default router;
