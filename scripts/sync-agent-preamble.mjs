// Copies newsroom/guides/_agent-preamble.md between the preamble markers of every .claude/agents/*.md.
// Run after editing the preamble: `node scripts/sync-agent-preamble.mjs` (parser/src/newsroom/preamble.test.ts checks it).
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pre = fs.readFileSync(path.join(root, "newsroom/guides/_agent-preamble.md"), "utf8").trim();
const dir = path.join(root, ".claude/agents");
const re = /<!-- preamble:start -->\n[\s\S]*?\n<!-- preamble:end -->/;
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith(".md"))) {
  const p = path.join(dir, f);
  const md = fs.readFileSync(p, "utf8");
  if (!re.test(md)) throw new Error(`${f}: no preamble markers`);
  // function replacement: `$` in the preamble must not be read as a replacement pattern
  const next = md.replace(re, () => `<!-- preamble:start -->\n${pre}\n<!-- preamble:end -->`);
  if (next !== md) {
    fs.writeFileSync(p, next);
    console.log(`updated ${f}`);
  }
}
