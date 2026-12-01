// parser/src/newsroom/preamble.test.ts — every agent file embeds the current newsroom/guides/_agent-preamble.md.
// Fix a failure with `node scripts/sync-agent-preamble.mjs`.
import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

const root = path.resolve(__dirname, "../../..");
const preamble = fs.readFileSync(path.join(root, "newsroom/guides/_agent-preamble.md"), "utf8").trim();

describe("agent preamble", () => {
  for (const f of fs.readdirSync(path.join(root, ".claude/agents")).filter((n) => n.endsWith(".md"))) {
    it(`${f} embeds the current preamble`, () => {
      const md = fs.readFileSync(path.join(root, ".claude/agents", f), "utf8");
      const m = md.match(/<!-- preamble:start -->\n([\s\S]*?)\n<!-- preamble:end -->/);
      expect(m?.[1].trim()).toBe(preamble);
    });
  }
});
