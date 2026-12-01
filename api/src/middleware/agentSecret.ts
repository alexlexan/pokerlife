// api/src/middleware/agentSecret.ts
import { Request, Response } from "express";
import { timingSafeEqual } from "crypto";

/** Guards /agent/* — only the local newsroom CLI holds AGENT_SECRET (never SYNC_SECRET). */
export function requireAgentSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-agent-secret"];
  const expected = process.env.AGENT_SECRET;

  if (
    !expected ||
    typeof secret !== "string" ||
    secret.length !== expected.length ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(expected))
  ) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}
