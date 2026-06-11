import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  if (req.headers["x-sync-secret"] !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// GET /config/:key
router.get("/:key", requireSyncSecret, async (req: Request, res: Response) => {
  const record = await prisma.config.findUnique({
    where: { key: req.params.key as string },
  });
  if (!record) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ key: record.key, value: record.value });
});

// PUT /config/:key   body: { value: string }
router.put("/:key", requireSyncSecret, async (req: Request, res: Response) => {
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
});

export default router;
