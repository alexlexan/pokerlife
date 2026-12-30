// api/src/routes/learnVideos.ts — public teaching videos, mounted at /learn/videos (routes/learn.ts).
import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { CARD_SELECT, DETAIL_SELECT, LEARN_VIDEO_LANGS, VISIBLE, isLearnVideoLang, pickRelated } from "../lib/learnVideos";
import { prisma } from "../lib/prisma";
import { SITEMAP_CACHE_CONTROL, SITEMAP_SLUGS_MAX } from "../lib/sitemap";

const router = Router();
// by the recording: an old review put up today still goes to the end
const NEWEST = [{ recordedAt: "desc" as const }, { publishedAt: "desc" as const }, { id: "asc" as const }];

// GET /learn/videos?lang=ru|en[&limit=] — every visible video of the language, newest recording first
router.get("/", asyncHandler(async (req, res) => {
  const { lang, limit } = req.query;
  if (!isLearnVideoLang(lang)) {
    sendError(res, 400, "invalid_lang", "lang: ru | en");
    return;
  }
  const n = typeof limit === "string" && /^[1-9]\d{0,2}$/.test(limit) ? Number(limit) : undefined;
  res.json(await prisma.learnVideo.findMany({
    where: { lang, ...VISIBLE }, orderBy: NEWEST, select: CARD_SELECT, ...(n ? { take: n } : {}),
  }));
}));

// GET /learn/videos/sitemap — registered before /:slug (so no video may be called «sitemap»)
router.get("/sitemap", asyncHandler(async (_req, res) => {
  const rows = await prisma.learnVideo.findMany({
    where: VISIBLE, orderBy: NEWEST, take: SITEMAP_SLUGS_MAX, select: { slug: true, lang: true, updatedAt: true, posterUrl: true },
  });
  res.setHeader("Cache-Control", SITEMAP_CACHE_CONTROL);
  res.json(rows);
}));

// GET /learn/videos/:slug?lang= — one video; only in another language → 404 other_language with details.langs
router.get("/:slug", asyncHandler(async (req, res) => {
  const { lang } = req.query;
  if (!isLearnVideoLang(lang)) {
    sendError(res, 400, "invalid_lang", "lang: ru | en");
    return;
  }
  const slug = req.params.slug as string;
  const rows = await prisma.learnVideo.findMany({ where: { slug, ...VISIBLE }, select: DETAIL_SELECT });
  const langs = LEARN_VIDEO_LANGS.filter((l) => rows.some((r) => r.lang === l));
  const video = rows.find((r) => r.lang === lang);
  if (!video) {
    if (langs.length) sendError(res, 404, "other_language", `Video exists only in: ${langs.join(", ")}`, { langs });
    else sendError(res, 404, "not_found", "Video not found");
    return;
  }
  const others = await prisma.learnVideo.findMany({
    where: { lang, slug: { not: slug }, ...VISIBLE }, orderBy: NEWEST, select: CARD_SELECT,
  });
  res.json({ ...video, langs, related: pickRelated(others, video.kind) });
}));

export default router;
