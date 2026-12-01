import { Request, Response, NextFunction } from "express";
import { Prisma } from "../generated/prisma/client";

function conflictTarget(meta: Record<string, unknown> | undefined): unknown {
  if (meta?.target) return meta.target;
  const cause = (meta?.driverAdapterError as { cause?: { constraint?: { fields?: string[]; index?: string } } } | undefined)?.cause;
  return cause?.constraint?.fields ?? cause?.constraint?.index;
}

/** A client error raised by a body parser (bad JSON → 400, too large → 413): status + safe type. */
function clientError(err: unknown): { status: number; type: string } | null {
  if (!err || typeof err !== "object") return null;
  const e = err as { status?: unknown; statusCode?: unknown; expose?: unknown; type?: unknown };
  const status = typeof e.status === "number" ? e.status : e.statusCode;
  if (typeof status !== "number" || status < 400 || status > 499 || e.expose !== true) return null;
  return { status, type: typeof e.type === "string" ? e.type : "bad request" };
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;
  const client = clientError(err);
  if (client) {
    res.status(client.status).json({ error: client.type });
    return;
  }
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
