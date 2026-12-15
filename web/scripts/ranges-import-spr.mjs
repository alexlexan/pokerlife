// web/scripts/ranges-import-spr.mjs — one-off: SPR Poker «Защита ББ v2.0» (cells sampled from the PDF into
// src/content/learn/ranges/spr-bb-defense.json) → our charts in src/content/learn/ranges/charts.json.
// Run from web/: node scripts/ranges-import-spr.mjs. After that charts.json is edited by hand — rerunning
// overwrites those edits, so the script refuses when charts.json exists (pass --force to overwrite).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const BASE = { "3bet": "raise", push: "allin", call: "call", fold: "fold", callFish: "fold", foldReg: "call" };
const FISH = { ...BASE, callFish: "call" };
const REG = { ...BASE, foldReg: "fold" };
/** SPR «MP» covers our UTG1 and LJ (owner, 2026-12-15). */
const VILLAINS = { UTG: ["UTG"], MP: ["UTG1", "LJ"], HJ: ["HJ"], CO: ["CO"], BTN: ["BTN"] };

/** A cell's labels (one, or two for a half-and-half cell) → shares; null for a pure fold. */
function mix(labels, map) {
  const out = {};
  for (const l of labels) out[map[l]] = (out[map[l]] ?? 0) + 100 / labels.length;
  if (out.fold === 100) return null;
  const ordered = {};
  for (const a of ["allin", "raise", "call", "limp", "fold"]) if (a in out) ordered[a] = out[a];
  return ordered;
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function fromSpr(raw) {
  const charts = [];
  for (const c of raw.charts) {
    if (c.openBb === 2.5 || ![40, 25].includes(c.stackBb)) continue;
    const hands = {}, vsFish = {}, vsReg = {};
    for (const [hand, labels] of Object.entries(c.hands)) {
      const base = mix(labels, BASE);
      if (base) hands[hand] = base;
      const fish = mix(labels, FISH), reg = mix(labels, REG);
      if (!same(fish, base)) vsFish[hand] = fish ?? { fold: 100 };
      if (!same(reg, base)) vsReg[hand] = reg ?? { fold: 100 };
    }
    for (const villain of VILLAINS[c.vs]) {
      charts.push({
        stack: c.stackBb, situation: "vsOpen", hero: "BB", villain, source: "spr", hands,
        ...(Object.keys(vsFish).length ? { vsFish } : {}),
        ...(Object.keys(vsReg).length ? { vsReg } : {}),
      });
    }
  }
  return charts;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL("../src/content/learn/ranges/", import.meta.url);
  const out = new URL("charts.json", dir);
  if (existsSync(out) && !process.argv.includes("--force")) {
    console.error("charts.json exists and may hold hand edits — pass --force to overwrite");
    process.exit(1);
  }
  const raw = JSON.parse(readFileSync(new URL("spr-bb-defense.json", dir), "utf8"));
  const charts = fromSpr(raw);
  writeFileSync(out, `${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), charts }, null, 1)}\n`);
  console.log(`charts.json: ${charts.length} charts`);
}
