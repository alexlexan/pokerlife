import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
  userId?: string;
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace("Bearer ", "");

  if (!token) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const payload = jwt.verify(token, process.env.NEXTAUTH_SECRET!) as { sub?: string; id?: string };
    req.userId = payload.id ?? payload.sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}
