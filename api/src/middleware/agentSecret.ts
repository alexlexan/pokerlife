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
 * Guards /agent/* — only the local newsroom CLI holds the secrets (never SYNC_SECRET).
 * AGENT_SECRET: full access. AGENT_EDIT_SECRET (optional): the proofreader's narrow role, see editorMayAccess.
 */
export function requireAgentSecret(req: Request, res: Response, next: () => void) {
  const header = req.headers["x-agent-secret"];
  const given = typeof header === "string" ? Buffer.from(header) : null;

  if (same(given, process.env.AGENT_SECRET)) {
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
