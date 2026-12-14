// parser/src/newsroom/rules-lint.test.ts — the newsroom rule files (guides, agents, commands, skills, sources) stay
// mechanically consistent: every `NR <command>` they name exists in the CLI help, every rule file they name exists,
// and every «section» they cite in a named file is really there. The meaning (contradictions, duplicates) is the
// weekly /rules-review's job; this catches the drift that a rename or a removed command leaves behind.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const root = path.resolve(__dirname, "../../..");
const ruleDirs = ["newsroom/guides", "newsroom/sources", ".claude/agents", ".claude/commands"];
const files = [
  ...ruleDirs.flatMap((d) => fs.readdirSync(path.join(root, d)).filter((n) => n.endsWith(".md")).map((n) => `${d}/${n}`)),
  ".claude/skills/image-search/SKILL.md",
  "ops/README.md",
];
const text = (f: string) => fs.readFileSync(path.join(root, f), "utf8");

// the CLI help is the `HELP` template in cli.ts: each command line starts at column 0 with lowercase words
const help = text("parser/src/newsroom/cli.ts").match(/const HELP = `([\s\S]*?)`;/)?.[1] ?? "";
const commands = new Set(
  help.split("\n").flatMap((l) => {
    const m = l.match(/^([a-z][a-z-]+)(?: ([a-z][a-z|-]+))?/);
    if (!m) return [];
    return m[2] ? [m[1], ...m[2].split("|").map((s) => `${m[1]} ${s}`)] : [m[1]];
  }),
);

/** Where a bare `name.md` resolves: the folders rule files live in. */
function resolveMd(name: string): string | null {
  for (const d of [...ruleDirs, ".claude/skills/image-search", "ops", "docs/product", ""]) {
    const p = path.join(d, name);
    if (fs.existsSync(path.join(root, p))) return p;
  }
  return null;
}

describe("newsroom rule files", () => {
  it("found the CLI help", () => expect(commands.size).toBeGreaterThan(40));

  for (const f of files) {
    const md = text(f);

    it(`${f}: every NR command exists in the CLI`, () => {
      const unknown = [...md.matchAll(/\bNR ([a-z][a-z-]+)(?: ([a-z][a-z-]+))?/g)]
        .filter(([, a, b]) => !commands.has(`${a} ${b}`) && !commands.has(a))
        .map(([m]) => m);
      expect(unknown).toEqual([]);
    });

    it(`${f}: every named rule file exists`, () => {
      const missing = [...md.matchAll(/`?((?:newsroom|\.claude|ops|docs)\/[\w./-]+\.md|\b[\w-]+\.md)\b/g)]
        .map(([, p]) => p)
        // docs/ are product notes, not rules (and may be the owner's uncommitted drafts)
        .filter((p) => !p.includes("<") && !p.includes("*") && !p.startsWith("docs/") && p !== "SKILL.md" && p !== "README.md")
        .filter((p) => (p.includes("/") ? !fs.existsSync(path.join(root, p)) : !resolveMd(p)));
      expect([...new Set(missing)]).toEqual([]);
    });

    it(`${f}: every «section» cited in a named file is there`, () => {
      const missing = [...md.matchAll(/([\w./-]+\.md)`?,? ?(?:→ |раздел |разделы )?«([^»]{3,60})»/g)]
        .map(([, file, section]) => ({ file, section, at: file.includes("/") ? (fs.existsSync(path.join(root, file)) ? file : null) : resolveMd(file) }))
        .filter(({ at, section }) => at && !text(at).toLowerCase().includes(section.toLowerCase()))
        .map(({ file, section }) => `${file} «${section}»`);
      expect([...new Set(missing)]).toEqual([]);
    });
  }
});
