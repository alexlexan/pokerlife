// parser/src/newsroom/guard.ts — commands only the operator (owner/Claude in chat) may run.
// Agents use `npm run -s newsroom`; these live behind `npm run -s nr-admin`, which is not in the agents' allow-list.
export const OPERATOR_COMMANDS = [
  "posts hide", "posts update", "players merge", "players results-clear",
  "channels add", "channels remove", "media-sources update", "notion setup",
] as const;

export function assertAgentCommand(cmd: string, flags: Record<string, string | true>, positional: string[] = []): void {
  const op = (OPERATOR_COMMANDS as readonly string[]).includes(cmd) || (cmd === "notion cleanup" && flags.yes === true);
  if (op) throw new Error(`"${cmd}" is an operator command: the owner runs it via \`npm run -s nr-admin -- ${cmd} …\``);
  if (cmd === "state set" && (positional[0] ?? "").startsWith("scout:")) {
    throw new Error("scout:* keys are written only by `scout mark`");
  }
}
