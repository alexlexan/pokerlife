// api/src/lib/stateKeys.ts — one Config table, two namespaces: what the newsroom agents may touch via
// /agent/state (AGENT_SECRET) and what the TG parser keeps via /config (SYNC_SECRET). Parser secrets
// (tg_session) are never reachable through /agent/state.

/**
 * Key prefixes of the newsroom CLI (parser/src/newsroom/cli.ts):
 * - `scout:<site>`, `scout:<site>-<festival>`, `scout:data-hooks`, `scout:proofread` — seen lists of `scout seen|mark`
 * - `hook:<player-slug>:<hm-event-id>` — data-desk news hooks already turned into a card (`state get|set`);
 * - `newsroom:*` — data-desk-last, weekly-last (`state get|set`), lessons-log, last-run (heartbeat), run-progress;
 * - `tg:<channel>` — reading positions of `tg position` (PUT only with a message id: `nr-admin tg position --set`).
 */
export const AGENT_STATE_PREFIXES = ["scout:", "hook:", "newsroom:", "tg:"] as const;

/**
 * Keys of the parser: the TG session, the legacy position map and per-channel positions `tg:<channel>`; the X reader's
 * state `x:*` (window, last post id, user ids, spend counters — parser/src/x/state.ts).
 */
const PARSER_KEYS = new Set(["tg_session", "tg_poll_state"]);
const PARSER_PREFIXES = ["tg:", "x:"];

const hasPrefix = (key: string, prefixes: readonly string[]) => prefixes.some((p) => key.startsWith(p) && key.length > p.length);

export function agentStateKeyAllowed(key: string): boolean {
  return hasPrefix(key, AGENT_STATE_PREFIXES);
}

/** 400 reason for a value the key cannot hold, or null. */
export function agentStateValueError(key: string, value: string): string | null {
  if (key.startsWith("tg:") && !/^\d+$/.test(value)) return "tg:* reading positions hold a message id (digits)";
  return null;
}

export function parserConfigKeyAllowed(key: string): boolean {
  return PARSER_KEYS.has(key) || hasPrefix(key, PARSER_PREFIXES);
}
