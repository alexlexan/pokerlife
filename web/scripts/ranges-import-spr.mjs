// web/scripts/ranges-import-spr.mjs — one-off: SPR Poker preflop chart PDFs (cells measured from the pages into
// src/content/learn/ranges/spr.json, shares rounded to 25%) and GTO Wizard solutions the owner may use
// (src/content/learn/ranges/gto.json, exact shares; rounded here to 25%) → our charts in
// src/content/learn/ranges/charts.json. Run from web/: node scripts/ranges-import-spr.mjs. After that charts.json is edited by hand — rerunning
// overwrites those edits, so the script refuses when charts.json exists (pass --force to overwrite).
//
// Owner decisions (2026-12-15): our stacks stay 100/40/25/15; a 30bb chart is shown at 25 and 40bb where there is no
// chart for that exact stack, a 12bb push/fold chart at 15bb (`calcStack` keeps the real stack); middle stage only;
// vs 2.5bb opens dropped. SPR's EP = our UTG, MP = UTG1. A missing opener (or, for opens, a missing seat between
// known ones) takes the chart of the nearest earlier one — a tighter opener means a safer, tighter answer.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ORDER = ["allin", "raise", "call", "limp", "fold"];
const SEATS = ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN", "SB", "BB"];
const SEAT = { EP: "UTG", UTG: "UTG", MP: "UTG1", LJ: "LJ", HJ: "HJ", CO: "CO", BTN: "BTN", SB: "SB", BB: "BB" };
const BASE = { "3bet": "raise", push: "allin", call: "call", fold: "fold", callFish: "fold", foldReg: "call" };
const FISH = { ...BASE, callFish: "call" };
const REG = { ...BASE, foldReg: "fold" };
/** Source stack → the stacks it is shown at. */
const SHOWN_AT = { 40: [40], 25: [25], 30: [40, 25], 12: [15] };

/** A cell ({ label: percent }) → our mix in action order; null for a pure fold. */
function mix(cell, map) {
  const sum = {};
  for (const [label, pct] of Object.entries(cell)) sum[map[label]] = (sum[map[label]] ?? 0) + pct;
  if (sum.fold === 100) return null;
  return Object.fromEntries(ORDER.filter((a) => sum[a]).map((a) => [a, sum[a]]));
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function convert(c) {
  const hands = {}, vsFish = {}, vsReg = {};
  for (const [hand, cell] of Object.entries(c.hands)) {
    const base = mix(cell, BASE), fish = mix(cell, FISH), reg = mix(cell, REG);
    if (base) hands[hand] = base;
    if (!same(fish, base)) vsFish[hand] = fish ?? { fold: 100 };
    if (!same(reg, base)) vsReg[hand] = reg ?? { fold: 100 };
  }
  return {
    hands,
    ...(Object.keys(vsFish).length ? { vsFish } : {}),
    ...(Object.keys(vsReg).length ? { vsReg } : {}),
  };
}

const keyOf = (c) => `${c.stack}/${c.situation}/${c.hero}/${c.villain ?? ""}`;
const idx = (p) => SEATS.indexOf(p);

export function fromSpr(raw) {
  const exact = new Map(), scaled = new Map();
  for (const c of raw.charts) {
    if (c.openBb === 2.5 || !SHOWN_AT[c.stackBb]) continue;
    const hero = SEAT[c.hero], villain = c.vs ? SEAT[c.vs] : undefined;
    const body = convert(c);
    for (const stack of SHOWN_AT[c.stackBb]) {
      const chart = {
        stack, situation: c.situation, hero, ...(villain ? { villain } : {}), source: "spr",
        ...(stack !== c.stackBb ? { calcStack: c.stackBb } : {}), ...body,
      };
      (stack === c.stackBb ? exact : scaled).set(keyOf(chart), chart);
    }
  }
  const all = new Map(scaled);
  for (const [k, c] of exact) all.set(k, c); // an exact-stack chart beats a rescaled one

  // fill gaps between known seats from the nearest earlier seat
  const groups = new Map();
  for (const c of all.values()) {
    const g = c.situation === "open" ? `${c.stack}/open` : `${c.stack}/vsOpen/${c.hero}`;
    groups.set(g, [...(groups.get(g) ?? []), c]);
  }
  for (const list of groups.values()) {
    const seatOf = (c) => (c.situation === "open" ? c.hero : c.villain);
    const known = new Map(list.map((c) => [seatOf(c), c]));
    const first = Math.min(...list.map((c) => idx(seatOf(c))));
    const last = Math.max(...list.map((c) => idx(seatOf(c))));
    for (let i = first + 1; i < last; i++) {
      if (known.has(SEATS[i])) continue;
      const from = known.get(SEATS[i - 1]);
      const copy = { ...from, ...(from.situation === "open" ? { hero: SEATS[i] } : { villain: SEATS[i] }) };
      known.set(SEATS[i], copy);
      all.set(keyOf(copy), copy);
    }
  }
  return sortCharts([...all.values()]);
}

/** Shares 0..1 of the non-fold actions → our mix in quarters (largest remainder, so it sums to 100); null = fold. */
export function quarters(cell) {
  const shares = { ...cell, fold: Math.max(0, 1 - Object.values(cell).reduce((a, b) => a + b, 0)) };
  const units = Object.fromEntries(Object.entries(shares).map(([a, v]) => [a, Math.floor(v * 4 + 1e-9)]));
  let left = 4 - Object.values(units).reduce((a, b) => a + b, 0);
  for (const a of Object.keys(shares).sort((x, y) => (shares[y] * 4 - units[y]) - (shares[x] * 4 - units[x]) || ORDER.indexOf(x) - ORDER.indexOf(y))) {
    if (left-- <= 0) break;
    units[a]++;
  }
  if (units.fold === 4) return null;
  return Object.fromEntries(ORDER.filter((a) => units[a]).map((a) => [a, units[a] * 25]));
}

/** GTO Wizard charts are taken as they are (exact stacks, no gap filling), shares rounded to quarters. */
export function fromGto(raw) {
  return raw.charts.map((c) => {
    const hands = {};
    for (const [hand, cell] of Object.entries(c.hands)) {
      const m = quarters(cell);
      if (m) hands[hand] = m;
    }
    return {
      stack: c.stack, situation: c.situation, hero: c.hero, ...(c.villain ? { villain: c.villain } : {}), source: "gto",
      ...(c.raiseTo ? { raiseTo: c.raiseTo } : {}), hands,
    };
  });
}

const sortCharts = (list) =>
  list.sort(
    (a, b) =>
      b.stack - a.stack ||
      a.situation.localeCompare(b.situation) ||
      idx(a.hero) - idx(b.hero) ||
      idx(a.villain ?? "UTG") - idx(b.villain ?? "UTG"),
  );

/** Our amateur version of a GTO chart (rules in amateur.json): opens other than SB become pure — raised when the
 * solver raises at least `minRaise`%, folded otherwise; then the listed hands fold. */
export function amateur(c, rules) {
  const fold = rules.fold[[c.stack, c.situation, c.hero, c.villain].filter(Boolean).join("/")];
  const pure = c.situation === "open" && c.hero !== "SB";
  if (!fold && !pure) return c;
  const hands = {};
  for (const [hand, m] of Object.entries(c.hands)) {
    if (fold?.includes(hand)) continue;
    if (!pure) hands[hand] = m;
    else if ((m.raise ?? 0) + (m.allin ?? 0) >= rules.minRaise) hands[hand] = m.allin > m.raise ? { allin: 100 } : { raise: 100 };
  }
  return { ...c, hands, amateur: true };
}

/** All sources; a GTO chart (in our amateur version) replaces an SPR one for the same spot. */
export function buildCharts(spr, gto, rules) {
  const all = new Map(fromSpr(spr).map((c) => [keyOf(c), c]));
  for (const c of fromGto(gto)) all.set(keyOf(c), amateur(c, rules));
  return sortCharts([...all.values()]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL("../src/content/learn/ranges/", import.meta.url);
  const out = new URL("charts.json", dir);
  if (existsSync(out) && !process.argv.includes("--force")) {
    console.error("charts.json exists and may hold hand edits — pass --force to overwrite");
    process.exit(1);
  }
  const read = (f) => JSON.parse(readFileSync(new URL(f, dir), "utf8"));
  const charts = buildCharts(read("spr.json"), read("gto.json"), read("amateur.json"));
  writeFileSync(out, `${JSON.stringify({ updated: new Date().toISOString().slice(0, 10), charts }, null, 1)}\n`);
  console.log(`charts.json: ${charts.length} charts`);
}
