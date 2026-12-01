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

export function needPos(positional: string[], i: number, name: string): string {
  const v = positional[i];
  if (!v) throw new Error(`missing ${name} argument`);
  return v;
}

/** --limit: positive integer, at most 100. */
export function parseLimit(v: string | true | undefined): number | undefined {
  if (v === undefined) return undefined;
  const n = typeof v === "string" && /^\d+$/.test(v) ? Number(v) : NaN;
  if (!(n >= 1 && n <= 100)) throw new Error("--limit must be an integer from 1 to 100");
  return n;
}

export function parseEnum<T extends string>(name: string, v: string | true | undefined, allowed: readonly T[]): T | undefined {
  if (v === undefined) return undefined;
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) throw new Error(`--${name} must be one of: ${allowed.join(", ")}`);
  return v as T;
}
