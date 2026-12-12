import { Request, Response, NextFunction } from "express";
import { resolveUser, type ApiClaims, type AuthProvider } from "../lib/users";
import { verifyApiToken } from "../lib/apiToken";
import type { Role } from "../generated/prisma/client";
import { sendError } from "../lib/httpError";

export interface AuthRequest extends Request {
  /** Internal User.id (not the Google id). */
  userId?: string;
  userRole?: Role;
  userBanned?: boolean;
  /** How this session signed in (the token's provider). */
  authProvider?: AuthProvider;
}

/** Bearer token from the web app (see web/src/lib/auth.ts), verified by lib/apiToken. */
function readClaims(req: Request): ApiClaims | null | "invalid" {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return null;
  return verifyApiToken(token);
}

async function attachUser(req: AuthRequest, claims: ApiClaims) {
  const user = await resolveUser(claims);
  req.userId = user.id;
  req.userRole = user.role;
  req.userBanned = user.bannedAt !== null;
  req.authProvider = claims.provider;
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const claims = readClaims(req);
  if (claims && claims !== "invalid") await attachUser(req, claims);
  next();
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const claims = readClaims(req);
  if (!claims) {
    sendError(res, 401, "unauthorized", "Unauthorized");
    return;
  }
  if (claims === "invalid") {
    sendError(res, 401, "invalid_token", "Invalid or expired token");
    return;
  }
  await attachUser(req, claims);
  next();
}
