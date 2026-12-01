// api/src/routes/agent/state.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";

const router = Router();
const KEY_RE = /^[a-z0-9_:.@-]{1,120}$/i;

router.get("/state/:key", asyncHandler(async (req, res) => {
  const key = req.params.key as string;
  if (!KEY_RE.test(key)) {
    res.status(400).json({ error: "bad key" });
    return;
  }
  const row = await prisma.config.findUnique({ where: { key } });
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ key, value: row.value });
}));

router.put("/state/:key", asyncHandler(async (req, res) => {
  const key = req.params.key as string;
  const { value } = (req.body ?? {}) as { value?: unknown };
  if (!KEY_RE.test(key) || typeof value !== "string") {
    res.status(400).json({ error: "bad key or value (value must be a string)" });
    return;
  }
  await prisma.config.upsert({ where: { key }, create: { key, value }, update: { value } });
  res.json({ ok: true });
}));

export default router;
