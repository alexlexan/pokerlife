import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireSyncSecret } from "../middleware/syncSecret";
import { sendError } from "../lib/httpError";
import { parserConfigKeyAllowed } from "../lib/stateKeys";

const router = Router();

/** Only the parser's own keys (tg_session, tg_poll_state, tg:<channel>, x:*); newsroom state lives behind /agent/state. */
function parserKeyGuard(req: Request, res: Response, next: () => void) {
  if (parserConfigKeyAllowed(req.params.key as string)) {
    next();
    return;
  }
  sendError(res, 403, "forbidden", "/config holds only the parser's keys (tg_session, tg_poll_state, tg:*, x:*)");
}

// GET /config/:key
router.get("/:key", requireSyncSecret, parserKeyGuard, asyncHandler(async (req: Request, res: Response) => {
  const record = await prisma.config.findUnique({
    where: { key: req.params.key as string },
  });
  if (!record) {
    sendError(res, 404, "not_found", "Not found");
    return;
  }
  res.json({ key: record.key, value: record.value });
}));

// PUT /config/:key   body: { value: string }
router.put("/:key", requireSyncSecret, parserKeyGuard, asyncHandler(async (req: Request, res: Response) => {
  const { value } = req.body as { value: string };
  if (typeof value !== "string") {
    sendError(res, 400, "invalid_body", "value must be a string");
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
