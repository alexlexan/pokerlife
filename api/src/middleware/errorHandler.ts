import { Request, Response, NextFunction } from "express";

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  console.error(`[${req.method} ${req.path}]`, err);
  if (res.headersSent) return;
  res.status(500).json({ error: "Internal server error" });
}
