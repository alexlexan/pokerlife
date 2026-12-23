// parser/src/newsroom/guard.ts — commands only the operator (owner/Claude in chat) may run.
// Agents use `parser/bin/nr`; these live behind `parser/bin/nr-admin`, which is not in the agents' allow-list.
export const OPERATOR_COMMANDS = [
  "posts hide", "posts update", "players merge", "players results-clear",
  "channels add", "channels remove", "media-sources update", "media-sources upsert", "media-sources remove", "notion setup", "notion setup-feedback",
  "streams add", "streams update", "streams remove", "festivals remove", "tg info", "media backfill-dims", "media generate",
  "markets resolve", "markets void", "points adjust", "points check",
  "shop orders", "shop done", "shop cancel",
  "feedback list", "feedback done",
  "videos encode", "videos poster", "videos upload", "videos add", "videos update", "videos show", "videos hide", "videos remove",
] as const;

/** State keys that feed the owner's digest: agents must not forge them. */
export const PROTECTED_STATE_KEYS = ["newsroom:lessons-log", "newsroom:last-run", "newsroom:run-progress", "newsroom:hm-refreshed", "newsroom:players-not-found", "newsroom:hm-history-left", "newsroom:festivals-skip"];

export function assertAgentCommand(cmd: string, flags: Record<string, string | true>, positional: string[] = []): void {
  const op = (OPERATOR_COMMANDS as readonly string[]).includes(cmd)
    || (cmd === "notion cleanup" && flags.yes === true)
    || (cmd === "tg position" && flags.set !== undefined)
    || (cmd === "media upload" && flags["allow-small"] !== undefined);
  if (op) throw new Error(`"${cmd}" is an operator command: the owner runs it via \`parser/bin/nr-admin ${cmd} …\``);
  if (cmd === "state set" && (positional[0] ?? "").startsWith("tg:")) {
    throw new Error("tg:* reading positions are set only by the operator: `parser/bin/nr-admin tg position <channel> --set N`");
  }
  if (cmd === "state set" && (positional[0] ?? "").startsWith("scout:")) {
    throw new Error("scout:* keys are written only by `scout mark`");
  }
  if (cmd === "state set" && PROTECTED_STATE_KEYS.includes(positional[0] ?? "")) {
    throw new Error(`${positional[0]} is written only by its own command (lessons add / heartbeat / the CLI's own write counter / players update with the Hendon Mob summary / players refresh-failed / players history-left / festivals remove --skip)`);
  }
}
