import { Request, Response, NextFunction } from "express";
import { Prisma } from "../generated/prisma/client";

function conflictTarget(meta: Record<string, unknown> | undefined): unknown {
  if (meta?.target) return meta.target;
  const cause = (meta?.driverAdapterError as { cause?: { constraint?: { fields?: string[]; index?: string } } } | undefined)?.cause;
  return cause?.constraint?.fields ?? cause?.constraint?.index;
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      res.status(409).json({ error: "conflict", target: conflictTarget(err.meta) });
      return;
    }
    if (err.code === "P2025") {
      res.status(404).json({ error: "not found" });
      return;
    }
  }
  console.error(`[${req.method} ${req.path}]`, err);
  res.status(500).json({ error: "Internal server error" });
}
