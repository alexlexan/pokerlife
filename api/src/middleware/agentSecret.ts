// api/src/middleware/agentSecret.ts
import { Request, Response } from "express";
import { timingSafeEqual } from "crypto";
import { sendError } from "../lib/httpError";

/** Guards /agent/* — only the local newsroom CLI holds AGENT_SECRET (never SYNC_SECRET). */
export function requireAgentSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-agent-secret"];
  const expected = process.env.AGENT_SECRET;

  const a = typeof secret === "string" ? Buffer.from(secret) : null;
  const b = expected ? Buffer.from(expected) : null;
  if (!a || !b || a.length !== b.length || !timingSafeEqual(a, b)) {
    sendError(res, 401, "unauthorized", "Unauthorized");
    return;
  }
  next();
}
