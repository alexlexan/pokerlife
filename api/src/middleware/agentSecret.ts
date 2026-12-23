// api/src/middleware/agentSecret.ts
import { Request, Response } from "express";
import { timingSafeEqual } from "crypto";
import { sendError } from "../lib/httpError";

function same(given: Buffer | null, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const b = Buffer.from(expected);
  return given.length === b.length && timingSafeEqual(given, b);
}

/**
 * State keys the editor role (proofreader) reads and writes: its seen-list, the lessons log of `lessons add` and the
 * run's write counter (the CLI counts every `posts edit` / `lessons add` for the honest heartbeat, parser progress.ts).
 */
const EDITOR_STATE_KEYS = new Set(["scout:proofread", "newsroom:lessons-log", "newsroom:run-progress"]);

/**
 * Routes open to AGENT_EDIT_SECRET (paths relative to /agent): read posts and players,
 * edit published posts (`posts edit`), its own state keys, the name dictionary (find/list, and add: the proofreader
 * upgrades a transliterated name once a real spelling is found). Everything else needs AGENT_SECRET.
 */
export function editorMayAccess(method: string, path: string): boolean {
  if (method === "GET" && (path === "/posts" || /^\/posts\/[^/]+$/.test(path) || path === "/recent" || path === "/players")) return true;
  if ((method === "GET" && (path === "/names" || path === "/names/find")) || (method === "POST" && path === "/names")) return true;
  if (method === "PATCH" && /^\/posts\/[^/]+\/edit$/.test(path)) return true;
  const state = /^\/state\/([^/]+)$/.exec(path);
  if (state && (method === "GET" || method === "PUT")) {
    try {
      return EDITOR_STATE_KEYS.has(decodeURIComponent(state[1]));
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Operator-only routes (paths relative to /agent): what `parser/bin/nr-admin` does and the agents' `parser/bin/nr`
 * refuses (parser/src/newsroom/guard.ts OPERATOR_COMMANDS). The server enforces it too, so an agent that reaches the
 * API around the CLI still cannot merge or delete players, drop results, remove sources, settle markets or move points.
 * Keep in step with OPERATOR_COMMANDS.
 */
export function adminOnly(method: string, path: string): boolean {
  if (method === "PATCH" && /^\/posts\/[^/]+$/.test(path)) return true; // posts update / posts hide (`/edit` stays open)
  if (method === "POST" && path === "/players/merge") return true;
  if (method === "DELETE" && /^\/players\/[^/]+\/results$/.test(path)) return true;
  if ((method === "POST" && path === "/channels") || (method === "DELETE" && /^\/channels\/[^/]+$/.test(path))) return true;
  if (method !== "GET" && /^\/media-sources(\/[^/]+)?$/.test(path)) return true;
  if (method !== "GET" && /^\/streams(\/[^/]+)?$/.test(path)) return true;
  if (method !== "GET" && /^\/learn-videos(\/|$)/.test(path)) return true;
  if (method === "DELETE" && /^\/festivals\/[^/]+$/.test(path)) return true;
  if (method === "POST" && /^\/markets\/[^/]+\/(resolve|void)$/.test(path)) return true;
  if (path === "/points/adjust" || path === "/points/check") return true;
  if (path === "/feedback" || /^\/feedback\/[^/]+\/done$/.test(path)) return true; // reports' contacts; DONE credits «Багхантер»
  if (/^\/shop(\/|$)/.test(path)) return true; // prize orders: buyers' contacts, done/cancel (refund) — `shop orders|done|cancel`
  // tg:* reading positions: the parser keeps them via /config (SYNC_SECRET); agents only read them
  const state = /^\/state\/([^/]+)$/.exec(path);
  if (state && method === "PUT") {
    try {
      const key = decodeURIComponent(state[1]);
      // tg:* reading positions; the owner's festival skip list (only `festivals remove --skip` writes it)
      return key.startsWith("tg:") || key === "newsroom:festivals-skip";
    } catch {
      return true;
    }
  }
  return false;
}

/**
 * The path as Express routes it: case-insensitive, trailing slashes ignored (Express 5 defaults). adminOnly is a
 * deny-list, so it must see `/Players/MERGE/` as `/players/merge` — otherwise that spelling reaches the handler.
 */
export function routePath(path: string): string {
  return path.toLowerCase().replace(/\/+$/, "") || "/";
}

let warnedNoAdmin = false;
/** Without AGENT_ADMIN_SECRET the old behaviour stays (AGENT_SECRET may do everything) — said once in the log. */
export function warnIfNoAdminSecret(env: Record<string, string | undefined> = process.env): void {
  if (env.AGENT_ADMIN_SECRET || warnedNoAdmin) return;
  warnedNoAdmin = true;
  console.warn("AGENT_ADMIN_SECRET is not set: AGENT_SECRET can call operator-only /agent routes (see ops/DEPLOY.md)");
}

/**
 * Guards /agent/* — only the local newsroom CLI holds the secrets (never SYNC_SECRET).
 * AGENT_ADMIN_SECRET (nr-admin): everything. AGENT_SECRET (agents): everything but adminOnly — while
 * AGENT_ADMIN_SECRET is unset, everything (rollout). AGENT_EDIT_SECRET (optional): the proofreader, see editorMayAccess.
 */
export function requireAgentSecret(req: Request, res: Response, next: () => void) {
  const header = req.headers["x-agent-secret"];
  const given = typeof header === "string" ? Buffer.from(header) : null;

  if (same(given, process.env.AGENT_ADMIN_SECRET)) {
    next();
    return;
  }
  if (same(given, process.env.AGENT_SECRET)) {
    if (process.env.AGENT_ADMIN_SECRET && adminOnly(req.method, routePath(req.path))) {
      sendError(res, 403, "forbidden", "Operator-only: run it via parser/bin/nr-admin (needs AGENT_ADMIN_SECRET)");
      return;
    }
    next();
    return;
  }
  if (same(given, process.env.AGENT_EDIT_SECRET)) {
    if (editorMayAccess(req.method, req.path)) {
      next();
      return;
    }
    sendError(res, 403, "forbidden", "The editor agent token cannot do this (needs AGENT_SECRET)");
    return;
  }
  sendError(res, 401, "unauthorized", "Unauthorized");
}
