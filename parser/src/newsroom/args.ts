// parser/src/newsroom/args.ts
import fs from "fs";

const SINGLE = new Set(["recent"]);

export function parseArgs(argv: string[]) {
  const words: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split(/=(.*)/s, 2);
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) flags[k] = argv[++i];
      else flags[k] = true;
    } else words.push(a);
  }
  const n = SINGLE.has(words[0]) ? 1 : 2;
  return { cmd: words.slice(0, n).join(" "), positional: words.slice(n), flags };
}

export function readJsonInput(flags: Record<string, string | true>): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (typeof flags.json === "string") return JSON.parse(flags.json);
  if (typeof flags["json-file"] === "string") return JSON.parse(fs.readFileSync(flags["json-file"], "utf8"));
  throw new Error("pass --json '<object>' or --json-file <path>");
}
