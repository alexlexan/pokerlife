import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

export interface LogEntry {
  method: string;
  path: string;
  status: number;
  ms: number;
  id: string;
  body?: unknown;
  /** From X-Agent-Name: which newsroom agent made the write. */
  agentName?: string;
  /** From X-Agent-Note: why it made it. */
  note?: string;
}

export function logLine(e: LogEntry): string {
  const agentWrite = e.path.startsWith("/agent/") && e.method !== "GET";
  return JSON.stringify({
    t: new Date().toISOString(), id: e.id, method: e.method, path: e.path, status: e.status, ms: Math.round(e.ms),
    ...(agentWrite
      ? {
          agent: true,
          ...(e.agentName ? { agentName: e.agentName } : {}),
          ...(e.note ? { note: e.note } : {}),
          // Field names only — never values (post bodies, secrets) — and only for accepted writes:
          // a rejected body (4xx/5xx) is attacker-shaped input, not a record of what changed.
          ...(e.status < 400 ? { fields: fieldNames(e.body) } : {}),
        }
      : {}),
  });
}

const MAX_FIELDS = 50;
const MAX_FIELD_NAME = 40;

/** Top-level keys of a plain-object body, sorted, at most 50, each cut to 40 chars. Arrays/scalars: []. */
export function fieldNames(body: unknown): string[] {
  if (!body || typeof body !== "object" || Array.isArray(body)) return [];
  return Object.keys(body).sort().slice(0, MAX_FIELDS).map((k) => k.slice(0, MAX_FIELD_NAME));
}

const MAX_HEADER_TEXT = 120;

/**
 * Free-text header value safe for a log line: first value, percent-decoded (the newsroom CLI encodes non-ASCII notes;
 * a malformed encoding is kept as is), control chars stripped, trimmed, capped at 120 characters.
 */
export function headerText(v: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(v) ? v[0] : v;
  if (typeof raw !== "string") return undefined;
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch { /* not percent-encoded: log it raw */ }
  // eslint-disable-next-line no-control-regex
  const stripped = text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").trim();
  const clean = Array.from(stripped).slice(0, MAX_HEADER_TEXT).join("").trim();
  return clean || undefined;
}

/** Client X-Request-Id if it is a short plain token, otherwise a fresh UUID (it is echoed in a header). */
export function requestId(v: string | string[] | undefined): string {
  const raw = Array.isArray(v) ? v[0] : v;
  return raw && /^[A-Za-z0-9._-]{1,64}$/.test(raw) ? raw : randomUUID();
}

/**
 * One JSON line per request on stdout; X-Request-Id echoed back. Agent writes also list the fields
 * they touched plus who (X-Agent-Name) and why (X-Agent-Note).
 */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const id = requestId(req.headers["x-request-id"]);
  res.setHeader("X-Request-Id", id);
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    if (req.path === "/health" || req.path === "/health/ready") return;
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    process.stdout.write(`${logLine({
      method: req.method, path: req.originalUrl.split("?")[0], status: res.statusCode, ms, id, body: req.body,
      agentName: headerText(req.headers["x-agent-name"]), note: headerText(req.headers["x-agent-note"]),
    })}\n`);
  });
  next();
}
