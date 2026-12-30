// api/src/routes/agent/learnVideos.ts — teaching videos for `nr-admin videos …`. The API never touches the files: a
// replaced or deleted one that no video uses any more is returned in `removed`, and the CLI deletes it from S3 (parser
// videoUpload.ts).
import { Router } from "express";
import type { Prisma } from "../../generated/prisma/client";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { isLearnVideoLang, parseLearnVideo, videoStateError, type Chapter } from "../../lib/learnVideos";
import { prisma } from "../../lib/prisma";
import { TAG, revalidateWeb } from "../../lib/revalidate";

const router = Router();
const FILES = ["url1080", "url720", "posterUrl"] as const;
const FILE_SELECT = { id: true, url1080: true, url720: true, posterUrl: true } as const;
const refresh = (slug: string) => void revalidateWeb([TAG.learnVideos, TAG.learnVideo(slug)]);

/** Of the row's old files, those no video refers to any more: a file may have moved to another field, or be shared by the RU and EN versions. */
async function unusedFiles(db: Prisma.TransactionClient, old: Record<(typeof FILES)[number], string | null>): Promise<string[]> {
  const urls = [...new Set(FILES.flatMap((k) => (old[k] ? [old[k]] : [])))];
  if (!urls.length) return [];
  const rows = await db.learnVideo.findMany({
    where: { OR: FILES.map((k) => ({ [k]: { in: urls } })) },
    select: { url1080: true, url720: true, posterUrl: true },
  });
  const used = new Set(rows.flatMap((r) => FILES.map((k) => r[k])));
  return urls.filter((u) => !used.has(u));
}

/** festivalSlug / playerSlugs → ids; a key that is absent stays untouched; festivalSlug null and playerSlugs [] clear. */
async function resolveLinks(body: Record<string, unknown>): Promise<{ festivalId?: string | null; playerIds?: { id: string }[] } | { error: string }> {
  const out: { festivalId?: string | null; playerIds?: { id: string }[] } = {};
  const { festivalSlug, playerSlugs } = body;
  if (festivalSlug === null) out.festivalId = null;
  else if (festivalSlug !== undefined) {
    if (typeof festivalSlug !== "string") return { error: "festivalSlug must be a string" };
    const f = await prisma.festival.findUnique({ where: { slug: festivalSlug }, select: { id: true } });
    if (!f) return { error: `unknown festival: ${festivalSlug}` };
    out.festivalId = f.id;
  }
  if (playerSlugs !== undefined) {
    if (!Array.isArray(playerSlugs) || playerSlugs.some((s) => typeof s !== "string")) return { error: "playerSlugs must be an array of strings" };
    const slugs = [...new Set(playerSlugs as string[])];
    const found = slugs.length ? await prisma.player.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } }) : [];
    const missing = slugs.filter((s) => !found.some((p) => p.slug === s));
    if (missing.length) return { error: `unknown players: ${missing.join(", ")}` };
    out.playerIds = found.map((p) => ({ id: p.id }));
  }
  return out;
}

// GET /agent/learn-videos — all of them, hidden too
router.get("/learn-videos", asyncHandler(async (_req, res) => {
  const rows = await prisma.learnVideo.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      slug: true, lang: true, kind: true, title: true, description: true, url1080: true, url720: true, posterUrl: true,
      durationSec: true, chapters: true, links: true, authorName: true, authorLinks: true, recordedAt: true, hidden: true, publishedAt: true,
      festival: { select: { slug: true } }, players: { select: { slug: true } },
    },
  });
  res.json(rows.map(({ festival, players, ...r }) => ({ ...r, festivalSlug: festival?.slug ?? null, playerSlugs: players.map((p) => p.slug) })));
}));

// POST /agent/learn-videos — create, always hidden
router.post("/learn-videos", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const p = parseLearnVideo(body, "create");
  const error = "error" in p ? p.error : videoStateError(p.data as Parameters<typeof videoStateError>[0]);
  if ("error" in p || error) {
    sendError(res, 400, "invalid_body", error!);
    return;
  }
  const { slug, lang } = p.data as { slug: string; lang: string };
  if (await prisma.learnVideo.findUnique({ where: { slug_lang: { slug, lang } }, select: { id: true } })) {
    sendError(res, 409, "conflict", `video ${slug} (${lang}) already exists: use videos update`);
    return;
  }
  const links = await resolveLinks(body);
  if ("error" in links) {
    sendError(res, 400, "invalid_body", links.error);
    return;
  }
  await prisma.learnVideo.create({
    data: {
      ...(p.data as Prisma.LearnVideoUncheckedCreateInput),
      ...(links.festivalId !== undefined ? { festivalId: links.festivalId } : {}),
      ...(links.playerIds ? { players: { connect: links.playerIds } } : {}),
    },
    select: { id: true },
  });
  res.status(201).json({ slug, lang, hidden: true });
}));

/** The video of /:slug/:lang, or null after a 404 has been sent. */
async function findVideo(req: { params: Record<string, unknown> }, res: Parameters<typeof sendError>[0]) {
  const { slug, lang } = req.params as { slug: string; lang: string };
  const row = isLearnVideoLang(lang)
    ? await prisma.learnVideo.findUnique({
        where: { slug_lang: { slug, lang } }, select: { ...FILE_SELECT, durationSec: true, chapters: true, authorName: true, authorLinks: true, publishedAt: true },
      })
    : null;
  if (!row) sendError(res, 404, "not_found", `Video ${slug} (${lang}) not found`);
  return row ? { slug, lang, row } : null;
}

// PATCH /agent/learn-videos/:slug/:lang — any fields; hidden:false shows it
router.patch("/learn-videos/:slug/:lang", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const p = parseLearnVideo(body, "update");
  if ("error" in p) {
    sendError(res, 400, "invalid_body", p.error);
    return;
  }
  if (!Object.keys(p.data).length && body.festivalSlug === undefined && body.playerSlugs === undefined) {
    sendError(res, 400, "invalid_body", "nothing to update");
    return;
  }
  const found = await findVideo(req, res);
  if (!found) return;
  const { slug, lang, row } = found;
  const error = videoStateError({ ...row, chapters: row.chapters as unknown as Chapter[], ...p.data });
  const links = error ? { error } : await resolveLinks(body);
  if ("error" in links) {
    sendError(res, 400, "invalid_body", links.error);
    return;
  }
  // one transaction: if the lookup of unused files fails, the write is rolled back and the list is not lost
  const removed = await prisma.$transaction(async (tx) => {
    await tx.learnVideo.update({
      where: { id: row.id },
      data: {
        ...(p.data as Prisma.LearnVideoUncheckedUpdateInput),
        ...(p.data.hidden === false && !row.publishedAt ? { publishedAt: new Date() } : {}),
        ...(links.festivalId !== undefined ? { festivalId: links.festivalId } : {}),
        ...(links.playerIds ? { players: { set: links.playerIds } } : {}),
      },
      select: { id: true },
    });
    return FILES.some((k) => p.data[k] !== undefined) ? unusedFiles(tx, row) : [];
  });
  refresh(slug);
  res.json({ slug, lang, removed });
}));

// DELETE /agent/learn-videos/:slug/:lang — for good
router.delete("/learn-videos/:slug/:lang", asyncHandler(async (req, res) => {
  const found = await findVideo(req, res);
  if (!found) return;
  const { slug, lang, row } = found;
  const removed = await prisma.$transaction(async (tx) => {
    await tx.learnVideo.delete({ where: { id: row.id }, select: { id: true } });
    return unusedFiles(tx, row);
  });
  refresh(slug);
  res.json({ slug, lang, removed });
}));

export default router;
