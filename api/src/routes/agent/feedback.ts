// api/src/routes/agent/feedback.ts — operator side of site feedback (nr-admin feedback list | done). DONE on a BUG/DATA
// report counts for its author's «Багхантер» (lib/achievements), and the report's Notion page gets «Готово»
// (lib/notionFeedback.ts — the same mirror POST /feedback writes).
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { recount } from "../../lib/achievements/recount";
import { setFeedbackPageStatus } from "../../lib/notionFeedback";
import { lockUsers } from "../../lib/points/referral";
import type { FeedbackStatus } from "../../generated/prisma/client";

const router = Router();
const STATUSES = new Set<FeedbackStatus>(["NEW", "IN_PROGRESS", "DONE"]);
/** Kinds that count for «Багхантер» (lib/achievements/counters.ts countBughunter). */
const BUG_KINDS = new Set(["BUG", "DATA"]);

// GET /agent/feedback[?status=NEW|IN_PROGRESS|DONE] — default NEW, oldest first, 100
router.get("/feedback", asyncHandler(async (req, res) => {
  const status = (typeof req.query.status === "string" ? req.query.status : "NEW") as FeedbackStatus;
  if (!STATUSES.has(status)) { sendError(res, 400, "invalid_status", "status: NEW | IN_PROGRESS | DONE"); return; }
  const feedback = await prisma.feedback.findMany({
    where: { status }, orderBy: { createdAt: "asc" }, take: 100,
    select: {
      id: true, kind: true, status: true, text: true, pageUrl: true, createdAt: true, notionPageId: true,
      user: { select: { id: true, nickname: true, email: true } },
    },
  });
  res.json({ feedback });
}));

// POST /agent/feedback/:id/done — the problem is fixed → {id, status: "DONE", notion: updated | not_mirrored | not_configured | failed}.
// Already DONE: with a Notion page → only the page status is retried ({…, already: true}); without one → 409.
router.post("/feedback/:id/done", asyncHandler(async (req, res) => {
  const fb = await prisma.feedback.findUnique({
    where: { id: req.params.id as string },
    select: { id: true, status: true, kind: true, userId: true, notionPageId: true },
  });
  if (!fb) { sendError(res, 404, "not_found", "Feedback not found"); return; }
  if (fb.status === "DONE") {
    // A repeat after a Notion failure: the DB part (and «Багхантер») is done, only retry the page's «Готово»
    if (!fb.notionPageId) { sendError(res, 409, "already_done", "Already DONE"); return; }
    res.json({ id: fb.id, status: "DONE", notion: await setFeedbackPageStatus(fb.notionPageId, "DONE"), already: true });
    return;
  }
  const author = fb.userId && BUG_KINDS.has(fb.kind) ? fb.userId : null;
  const moved = await prisma.$transaction(async (tx) => {
    if (author) await lockUsers(tx, [author]);
    const r = await tx.feedback.updateMany({ where: { id: fb.id, status: { in: ["NEW", "IN_PROGRESS"] } }, data: { status: "DONE" } });
    if (r.count === 0) return false;
    if (author) await recount(tx, "bughunter", author);
    return true;
  });
  if (!moved) { sendError(res, 409, "already_done", "Status changed"); return; }
  // after the commit: the DB is the source of truth; a Notion failure is reported, not rolled back
  const notion = fb.notionPageId ? await setFeedbackPageStatus(fb.notionPageId, "DONE") : "not_mirrored";
  res.json({ id: fb.id, status: "DONE", notion });
}));

export default router;
