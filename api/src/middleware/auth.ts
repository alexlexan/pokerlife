import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { resolveUser, type ApiClaims } from "../lib/users";
import type { Role } from "../generated/prisma/client";
import { sendError } from "../lib/httpError";

export interface AuthRequest extends Request {
  /** Internal User.id (not the Google id). */
  userId?: string;
  userRole?: Role;
  userBanned?: boolean;
}

/** Verifies the HS256 token signed by the web app (see web/src/lib/auth.ts). */
function readClaims(req: Request): ApiClaims | null | "invalid" {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.NEXTAUTH_SECRET!, { algorithms: ["HS256"] }) as jwt.JwtPayload & {
      email?: string | null;
      name?: string | null;
      picture?: string | null;
      id?: string;
    };
    const sub = payload.sub ?? payload.id;
    if (!sub) return "invalid";
    return { sub, email: payload.email ?? null, name: payload.name ?? null, picture: payload.picture ?? null };
  } catch {
    return "invalid";
  }
}

async function attachUser(req: AuthRequest, claims: ApiClaims) {
  const user = await resolveUser(claims);
  req.userId = user.id;
  req.userRole = user.role;
  req.userBanned = user.bannedAt !== null;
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
