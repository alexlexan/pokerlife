import { Request, Response, NextFunction } from "express";
import { Prisma } from "../generated/prisma/client";
import { HttpError, sendError } from "../lib/httpError";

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

const PARSER_CODES: Record<string, { code: string; message: string }> = {
  "entity.parse.failed": { code: "bad_json", message: "Request body is not valid JSON" },
  "entity.too.large": { code: "too_large", message: "Request body is too large" },
};

/** Unknown route → JSON 404 in the common format (instead of Express's HTML page). */
export function notFoundHandler(_req: Request, res: Response) {
  sendError(res, 404, "not_found", "Route not found");
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;
  if (err instanceof HttpError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }
  const client = clientError(err);
  if (client) {
    const known = PARSER_CODES[client.type];
    sendError(res, client.status, known?.code ?? "bad_request", known?.message ?? client.type);
    return;
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      const target = conflictTarget(err.meta);
      const fields = Array.isArray(target) ? target.join(", ") : typeof target === "string" ? target : "a unique field";
      sendError(res, 409, "conflict", `Already exists (unique: ${fields})`);
      return;
    }
    if (err.code === "P2003") {
      sendError(res, 409, "in_use", "Still referenced by other records (delete or move them first)");
      return;
    }
    if (err.code === "P2025") {
      sendError(res, 404, "not_found", "Record not found");
      return;
    }
  }
  console.error(`[${req.method} ${req.path}]`, err);
  sendError(res, 500, "internal", "Internal server error");
}
