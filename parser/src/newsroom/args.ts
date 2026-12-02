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

/** The agents' own temp files (/tmp/nr-*), checked after resolving symlinks. */
const TMP_FILE = /^\/(private\/)?tmp\/nr-[^/]+$/;

/**
 * Non-empty trimmed lines of a /tmp/nr-* file passed as --<flag> (any other path, after realpath, is refused).
 * `split: true` also splits each line on commas (URL lists: one per line or comma-separated).
 */
export function readTmpLines(flag: string, file: string, opts: { split?: boolean } = {}): string[] {
  let real: string;
  try {
    real = fs.realpathSync(file);
  } catch {
    throw new Error(`--${flag} ${file}: no such file (must be /tmp/nr-*)`);
  }
  if (!TMP_FILE.test(real)) throw new Error(`--${flag} must be a /tmp/nr-* file (got ${file} → ${real})`);
  const lines = fs.readFileSync(real, "utf8").split("\n");
  return (opts.split ? lines.flatMap((l) => l.split(",")) : lines).map((l) => l.trim()).filter(Boolean);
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
