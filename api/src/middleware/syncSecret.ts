import { Request, Response } from "express";
import { timingSafeEqual } from "crypto";
import { sendError } from "../lib/httpError";

export function requireSyncSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-sync-secret"];
  const expected = process.env.SYNC_SECRET;

  if (
    !secret ||
    !expected ||
    typeof secret !== "string" ||
    secret.length !== expected.length ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(expected))
  ) {
    sendError(res, 401, "unauthorized", "Unauthorized");
    return;
  }
  next();
}
