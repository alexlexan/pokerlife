// api/src/routes/agent/mediaSources.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { oneOf, parseFields } from "../../lib/fields";
import { sendError } from "../../lib/httpError";
import { normalizeXHandleField } from "../../lib/xHandle";
import { slugify } from "../../lib/slug";

const router = Router();

const EDITABLE = {
  name: "string", avatarUrl: "mediaUrl", description: "string", active: "bool", xHandle: "string",
  mode: oneOf(["VERBATIM", "REWRITE"] as const),
} as const;

function parseBody(body: unknown) {
  const f = parseFields((body ?? {}) as Record<string, unknown>, EDITABLE, ["name", "active", "mode"]);
  if ("error" in f) return f;
  return normalizeXHandleField(f.data as Record<string, unknown>);
}

router.get("/media-sources", asyncHandler(async (_req, res) => {
  res.json(await prisma.mediaSource.findMany({
    orderBy: { name: "asc" },
    select: { slug: true, name: true, tgChannel: true, xHandle: true, mode: true, active: true, avatarUrl: true },
  }));
}));

// POST /agent/media-sources { slug, name, xHandle?, avatarUrl?, description?, mode?, active? } — upsert by slug
// (a media source without a TG channel, e.g. one followed on X only; TG channels are attached via channels add)
router.post("/media-sources", asyncHandler(async (req, res) => {
  const rawSlug = req.body?.slug;
  const slug = typeof rawSlug === "string" ? slugify(rawSlug) : "";
  if (!slug) {
    sendError(res, 400, "invalid_body", "slug is required");
    return;
  }
  const f = parseBody(req.body);
  if ("error" in f) {
    sendError(res, 400, "invalid_body", f.error);
    return;
  }
  const exists = await prisma.mediaSource.findUnique({ where: { slug }, select: { id: true } });
  if (exists) {
    await prisma.mediaSource.update({ where: { slug }, data: f.data });
    res.json({ slug, created: false });
    return;
  }
  if (typeof f.data.name !== "string" || !f.data.name) {
    sendError(res, 400, "invalid_body", "name is required for a new media source");
    return;
  }
  await prisma.mediaSource.create({ data: { ...f.data, name: f.data.name, slug } });
  res.status(201).json({ slug, created: true });
}));

router.patch("/media-sources/:slug", asyncHandler(async (req, res) => {
  const f = parseBody(req.body);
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

// DELETE /agent/media-sources/:slug — removes a source added by mistake or dropped for good, with its hidden posts
// (their likes and comments go with them) and its subscriptions. Refused while it still has published posts (hide them
// first) or a TG channel (channels remove first: the TG reader keeps its own position).
router.delete("/media-sources/:slug", asyncHandler(async (req, res) => {
  const slug = req.params.slug as string;
  const source = await prisma.mediaSource.findUnique({ where: { slug }, select: { id: true, tgChannel: true } });
  if (!source) {
    sendError(res, 404, "not_found", "Media source not found");
    return;
  }
  if (source.tgChannel) {
    sendError(res, 409, "conflict", `media source has TG channel @${source.tgChannel}: run channels remove first`);
    return;
  }
  const published = await prisma.post.count({ where: { mediaSourceId: source.id, published: true } });
  if (published > 0) {
    sendError(res, 409, "conflict", `media source has ${published} published posts: hide them first`);
    return;
  }
  const result = await prisma.$transaction(async (tx) => {
    const posts = await tx.post.deleteMany({ where: { mediaSourceId: source.id } });
    const subscriptions = await tx.subscription.deleteMany({ where: { mediaSourceId: source.id } });
    await tx.mediaSource.delete({ where: { id: source.id } });
    return { posts: posts.count, subscriptions: subscriptions.count };
  });
  res.json({ slug, removed: true, ...result });
}));

export default router;
