// api/src/routes/agent/mediaSources.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { oneOf, parseFields } from "../../lib/fields";
import { sendError } from "../../lib/httpError";

const router = Router();

router.get("/media-sources", asyncHandler(async (_req, res) => {
  res.json(await prisma.mediaSource.findMany({
    orderBy: { name: "asc" },
    select: { slug: true, name: true, tgChannel: true, mode: true, active: true, avatarUrl: true },
  }));
}));

router.patch("/media-sources/:slug", asyncHandler(async (req, res) => {
  const f = parseFields(req.body ?? {}, {
    name: "string", avatarUrl: "mediaUrl", description: "string", active: "bool",
    mode: oneOf(["VERBATIM", "REWRITE"] as const),
  }, ["name", "active", "mode"]);
  if ("error" in f) {
    sendError(res, 400, "invalid_body", f.error);
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.mediaSource.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    sendError(res, 404, "not_found", "Media source not found");
    return;
  }
  await prisma.mediaSource.update({ where: { slug }, data: f.data });
  res.json({ slug, ok: true });
}));

export default router;
