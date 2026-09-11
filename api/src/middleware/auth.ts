import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
  userId?: string;
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");
  if (!token) return next();

  try {
    const payload = jwt.verify(token, process.env.NEXTAUTH_SECRET!, {
      algorithms: ["HS256"],
    }) as { sub?: string; id?: string };
    req.userId = payload.id ?? payload.sub;
  } catch {
    // Invalid token — treat as unauthenticated
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const payload = jwt.verify(token, process.env.NEXTAUTH_SECRET!, {
      algorithms: ["HS256"],
    }) as { sub?: string; id?: string };
    req.userId = payload.id ?? payload.sub;
    if (!req.userId) {
      res.status(401).json({ error: "Invalid token: missing user id" });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
    return;
  }
}
