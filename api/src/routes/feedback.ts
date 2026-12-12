// api/src/routes/feedback.ts — public feedback: «Сообщить о проблеме» (site footer dialog) and the /partners form.
import { createHash } from "crypto";
import express, { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { optionalAuth, type AuthRequest } from "../middleware/auth";
import {
  SCREENSHOT_MAX_BYTES,
  clientIp,
  createRateLimiter,
  isHoneypot,
  sniffImage,
  validateFeedback,
} from "../lib/feedback";
import { createFeedbackPage, type FeedbackForNotion } from "../lib/notionFeedback";
import { s3Configured, uploadBuffer } from "../lib/s3";

const router = Router();

/** Saved feedback per IP: 5 per 10 minutes. */
export const feedbackLimiter = createRateLimiter({ limit: 5, windowMs: 10 * 60_000 });
/** Screenshot uploads per IP: 10 per 10 minutes (a visitor may pick another file). */
export const screenshotLimiter = createRateLimiter({ limit: 10, windowMs: 10 * 60_000 });
/**
 * All screenshot uploads together: 200 a day (~1 GB at the 5 MB cap). Uploads need no sign-in, so even with honest
 * per-IP counting many addresses could use the CDN as free image hosting; real bug reports are a few a day.
 */
export const screenshotDailyLimiter = createRateLimiter({ limit: 200, windowMs: 24 * 60 * 60_000 });
const ALL = "all";

const RATE_MESSAGE = "Too many messages — try again in a few minutes";

const notionSelect = {
  id: true, kind: true, status: true, text: true, contact: true, name: true, company: true, interest: true,
  pageUrl: true, userAgent: true, viewport: true, screenshotUrl: true, createdAt: true,
  user: { select: { email: true, name: true } },
} as const;

/** Fire-and-forget: create the Notion page and remember its id. Never throws. */
async function mirrorToNotion(row: FeedbackForNotion): Promise<void> {
  const pageId = await createFeedbackPage(row);
  if (!pageId) return;
  await prisma.feedback
    .update({ where: { id: row.id }, data: { notionPageId: pageId }, select: { id: true } })
    .catch((e: unknown) => console.error(`[feedback] storing notionPageId for ${row.id} failed:`, e));
}

// POST /feedback { kind, text, contact?, name?, company?, interest?, pageUrl?, userAgent?, viewport?, screenshotUrl?, website? }
// Public; a signed-in visitor (Bearer token) is attached as the author. `website` is a honeypot: filled → 201, nothing saved.
router.post("/", optionalAuth, asyncHandler(async (req: AuthRequest, res) => {
  const ip = clientIp(req.headers, req.socket.remoteAddress);
  if (feedbackLimiter.blocked(ip)) {
    sendError(res, 429, "rate_limited", RATE_MESSAGE);
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (isHoneypot(body)) {
    feedbackLimiter.hit(ip);
    res.status(201).json({ ok: true });
    return;
  }
  const checked = validateFeedback(body);
  if (!checked.ok) {
    sendError(res, 400, checked.error, checked.message);
    return;
  }
  feedbackLimiter.hit(ip);
  const row = await prisma.feedback.create({
    data: { ...checked.data, ...(req.userId ? { userId: req.userId } : {}) },
    select: notionSelect,
  });
  void mirrorToNotion(row as FeedbackForNotion);
  res.status(201).json({ ok: true });
}));

// POST /feedback/screenshot — the raw image as the body (Content-Type image/png|jpeg|webp), ≤ 5 MB.
// The type is read from the file's first bytes; stored on our CDN as assets/feedback/<sha1>.<ext> → { url }.
router.post(
  "/screenshot",
  express.raw({ type: () => true, limit: SCREENSHOT_MAX_BYTES }),
  asyncHandler(async (req, res) => {
    const ip = clientIp(req.headers, req.socket.remoteAddress);
    if (screenshotLimiter.blocked(ip) || screenshotDailyLimiter.blocked(ALL)) {
      sendError(res, 429, "rate_limited", RATE_MESSAGE);
      return;
    }
    const buf = Buffer.isBuffer(req.body) ? req.body : null;
    if (!buf || buf.length === 0) {
      sendError(res, 400, "empty", "Send the image file as the request body");
      return;
    }
    const image = sniffImage(buf);
    if (!image) {
      sendError(res, 415, "unsupported_type", "Only PNG, JPEG or WebP images");
      return;
    }
    if (!s3Configured()) {
      sendError(res, 503, "uploads_disabled", "Screenshot uploads are not configured on this server");
      return;
    }
    screenshotLimiter.hit(ip);
    screenshotDailyLimiter.hit(ALL);
    const sha1 = createHash("sha1").update(buf).digest("hex");
    const url = await uploadBuffer(buf, `assets/feedback/${sha1}.${image.ext}`, image.contentType);
    res.status(201).json({ url });
  }),
);

export default router;
