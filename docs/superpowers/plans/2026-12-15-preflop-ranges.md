# Чарты префлопа (v1: защита ББ от SPR) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** страница `/learn/tools/ranges` (RU/EN) — матрица 13×13 со смешанными долями действий; в v1 данные —
12 чартов защиты ББ от SPR Poker (40 и 25bb), остальные споты на экране неактивны («скоро»).

**Architecture:** третий инструмент рядом с калькуляторами эквити и ICM (ветка `feat/poker-tools`): `Tool` получает
`"ranges"`, и хаб, меню «Обучение → Калькуляторы», сайтмап и баннеры глоссария подхватывают его сами. Чистая
логика — `web/src/lib/learn/ranges/` (руки, модель, спот в URL) под тестами vitest. Данные — JSON в
`web/src/content/learn/ranges/charts.json`, его один раз собирает скрипт `web/scripts/ranges-import-spr.mjs` из
сырого разбора PDF (`spr-bb-defense.json`). Правки владельца дальше — прямо в `charts.json` (через Claude).
API и база не меняются.

**Tech Stack:** Next.js 16 App Router, next-intl, Tailwind v4, vitest (environment `node`).

**Spec:** `docs/superpowers/specs/2026-12-15-preflop-ranges-design.md`.
**Макеты:** Doop «PokerLife — Redesign» (`xokAQoqFkI`), страница «Обучение»: «чарты префлопа (desktop)» `NZDaO2VO59`,
«(mobile)» `C19b2e1BbD`; компоненты `SpotStep`, `ActionTile`; токены `--color-act-allin/raise/call/fold`.

---

## Правила работы

- Рабочая копия `/Users/aleks/Documents/PokerLife` всегда на `main`. Работа — в worktree от ветки калькуляторов:
  `git -C /Users/aleks/Documents/PokerLife worktree add ../PokerLife-ranges -b feat/preflop-ranges feat/poker-tools`,
  дальше всё в `/Users/aleks/Documents/PokerLife-ranges`. Зависимости: `cd web && npm ci`.
- В worktree скопировать неотслеживаемые файлы из `main`: спецификацию, этот план и
  `web/src/content/learn/ranges/spr-bb-defense.json` (по тем же путям) — и закоммитить первым коммитом.
- Не трогать `.env*`, API, миграции.
- Каждый коммит заканчивается пустой строкой и `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Файлы
  добавлять по имени.
- Проверки: после задачи — `cd web && npx vitest run <файл>`; в конце фаз — `npx vitest run && npx tsc --noEmit && npm run lint`.

## Файлы

**Логика (`web/src/lib/learn/ranges/`)**
- `hands.ts` — 169 рук в порядке сетки, `handAt`, `combos`, `isHand`.
- `model.ts` — типы (`Position`, `Stack`, `Situation`, `Action`, `Mix`, `Opponent`, `Chart`, `Spot`), `mixOf`,
  `mainAction`, `totals`, `hasLayer`, `isMix`.
- `charts.ts` — `CHARTS` из `charts.json`, `findChart`, `spotsWith`, `DEFAULT_SPOT`.
- `url.ts` — `spotToQuery`, `spotFromQuery`, `RANGE_KEYS`.
- Тесты: `hands.test.ts`, `model.test.ts`, `charts.test.ts`, `url.test.ts`, `spr.test.ts`.

**Данные и скрипт**
- `web/src/content/learn/ranges/spr-bb-defense.json` — сырой разбор PDF (уже есть, не править).
- `web/scripts/ranges-import-spr.mjs` — `fromSpr(raw)` + запуск `node scripts/ranges-import-spr.mjs`.
- `web/src/content/learn/ranges/charts.json` — результат скрипта; дальше правится руками.

**UI (`web/src/components/learn/tools/ranges/`)**
- `range-matrix.tsx`, `spot-chain.tsx`, `action-tiles.tsx`, `hand-mix.tsx`, `ranges-view.tsx`.

**Страница и прочее**
- Create `web/src/app/[locale]/learn/tools/ranges/page.tsx`.
- Modify `web/src/lib/learn/tools/term-tools.ts` (+тест), `web/src/lib/sitemap.test.ts`, `web/src/app/globals.css`,
  `web/messages/ru.json`, `web/messages/en.json`.

---

## Фаза 1. Логика и данные

### Task 1: Руки

**Files:**
- Create: `web/src/lib/learn/ranges/hands.ts`
- Test: `web/src/lib/learn/ranges/hands.test.ts`

- [ ] **Step 1: Тест**

```ts
import { describe, expect, it } from "vitest";
import { HANDS, combos, handAt, isHand } from "./hands";

describe("hands", () => {
  it("169 hands in grid order: pairs on the diagonal, suited above, offsuit below", () => {
    expect(HANDS).toHaveLength(169);
    expect(new Set(HANDS).size).toBe(169);
    expect(handAt(0, 0)).toBe("AA");
    expect(handAt(0, 1)).toBe("AKs");
    expect(handAt(1, 0)).toBe("AKo");
    expect(handAt(12, 11)).toBe("32o");
    expect(handAt(12, 12)).toBe("22");
    expect(HANDS[13]).toBe("AKo");
  });
  it("combos: pair 6, suited 4, offsuit 12 — 1326 in all", () => {
    expect([combos("QQ"), combos("AJs"), combos("72o")]).toEqual([6, 4, 12]);
    expect(HANDS.reduce((s, h) => s + combos(h), 0)).toBe(1326);
  });
  it("isHand", () => {
    expect(isHand("T9s")).toBe(true);
    expect(isHand("9Ts")).toBe(false);
    expect(isHand("AA s")).toBe(false);
  });
});
```

- [ ] **Step 2:** `npx vitest run src/lib/learn/ranges/hands.test.ts` — падает (нет модуля).
- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/ranges/hands.ts — the 169 starting hands of a 13×13 range chart: row/col 0 = A … 12 = 2,
// pairs on the diagonal, suited above it («AKs» at row 0, col 1), offsuit below («AKo» at row 1, col 0).
export const RANKS = "AKQJT98765432";
export type Hand = string;

export function handAt(row: number, col: number): Hand {
  if (row === col) return RANKS[row] + RANKS[col];
  return row < col ? `${RANKS[row]}${RANKS[col]}s` : `${RANKS[col]}${RANKS[row]}o`;
}

export const HANDS: readonly Hand[] = Array.from({ length: 169 }, (_, k) => handAt(Math.floor(k / 13), k % 13));
const SET = new Set(HANDS);
export const isHand = (h: string): h is Hand => SET.has(h);

/** Card combinations of a hand: a pair 6, suited 4, offsuit 12. */
export const combos = (h: Hand): number => (h.length === 2 ? 6 : h[2] === "s" ? 4 : 12);
```

- [ ] **Step 4:** тест проходит.
- [ ] **Step 5: Commit** — `git add web/src/lib/learn/ranges/hands.ts web/src/lib/learn/ranges/hands.test.ts && git commit -m "web(ranges): 169 hands in grid order"`.

### Task 2: Модель чарта

**Files:**
- Create: `web/src/lib/learn/ranges/model.ts`
- Test: `web/src/lib/learn/ranges/model.test.ts`

- [ ] **Step 1: Тест**

```ts
import { describe, expect, it } from "vitest";
import { hasLayer, isMix, mainAction, mixOf, totals, type Chart } from "./model";

const chart: Chart = {
  stack: 25, situation: "vsOpen", hero: "BB", villain: "BTN", source: "spr",
  hands: { AA: { raise: 100 }, AJo: { allin: 40, call: 35, fold: 25 }, K9o: { call: 100 } },
  vsFish: { "72o": { call: 100 } },
  vsReg: { K9o: { fold: 100 } },
};

describe("model", () => {
  it("mixOf: the chart's mix, a missing hand folds, layers override per opponent", () => {
    expect(mixOf(chart, "AJo")).toEqual({ allin: 40, call: 35, fold: 25 });
    expect(mixOf(chart, "72o")).toEqual({ fold: 100 });
    expect(mixOf(chart, "72o", "fish")).toEqual({ call: 100 });
    expect(mixOf(chart, "K9o", "reg")).toEqual({ fold: 100 });
    expect(mixOf(chart, "K9o", "fish")).toEqual({ call: 100 });
  });
  it("mainAction: the biggest share; a tie goes to the more aggressive action", () => {
    expect(mainAction({ allin: 40, call: 35, fold: 25 })).toBe("allin");
    expect(mainAction({ call: 50, fold: 50 })).toBe("call");
    expect(mainAction({ raise: 50, call: 50 })).toBe("raise");
  });
  it("totals: combos per action, 1326 in all; simple = every hand to its main action", () => {
    const t = totals(chart);
    expect(t.raise).toBeCloseTo(6);
    expect(t.allin).toBeCloseTo(12 * 0.4);
    expect(t.call).toBeCloseTo(12 * 0.35 + 12);
    expect(Object.values(t).reduce((a, b) => a + b, 0)).toBeCloseTo(1326);
    const s = totals(chart, "default", true);
    expect(s.allin).toBe(12);
    expect(s.call).toBe(12);
  });
  it("hasLayer and isMix", () => {
    expect(hasLayer(chart, "fish")).toBe(true);
    expect(hasLayer({ ...chart, vsReg: undefined }, "reg")).toBe(false);
    expect(hasLayer(chart, "default")).toBe(true);
    expect(isMix({ call: 50, fold: 50 })).toBe(true);
    expect(isMix({ call: 50, fold: 40 })).toBe(false);
    expect(isMix({ call: 100, bet: 0 } as never)).toBe(false);
  });
});
```

- [ ] **Step 2:** запустить — падает.
- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/ranges/model.ts — a preflop range chart: for every hand the shares of each action (0..100, sum 100),
// plus optional layers «против любителя» / «против сильного рега» that override some hands. A hand missing from a
// chart folds. Spec: docs/superpowers/specs/2026-12-15-preflop-ranges-design.md.
import { HANDS, combos, type Hand } from "./hands";

export const POSITIONS = ["UTG", "UTG1", "LJ", "HJ", "CO", "BTN", "SB", "BB"] as const;
export type Position = (typeof POSITIONS)[number];
export const STACKS = [100, 40, 25, 15] as const;
export type Stack = (typeof STACKS)[number];
export const SITUATIONS = ["open", "vsOpen"] as const;
export type Situation = (typeof SITUATIONS)[number];
/** Most aggressive first: the order of the stripes in a cell, of the tiles and of tie-breaks. */
export const ACTIONS = ["allin", "raise", "call", "limp", "fold"] as const;
export type Action = (typeof ACTIONS)[number];
export const OPPONENTS = ["default", "fish", "reg"] as const;
export type Opponent = (typeof OPPONENTS)[number];

export type Mix = Partial<Record<Action, number>>;
export type Spot = { stack: Stack; situation: Situation; hero: Position; villain?: Position };
export type Chart = Spot & {
  hands: Partial<Record<Hand, Mix>>;
  vsFish?: Partial<Record<Hand, Mix>>;
  vsReg?: Partial<Record<Hand, Mix>>;
  source: "spr" | "pokerlife";
};

const FOLD: Mix = { fold: 100 };
const layer = (c: Chart, opp: Opponent) => (opp === "fish" ? c.vsFish : opp === "reg" ? c.vsReg : undefined);

export const mixOf = (c: Chart, hand: Hand, opp: Opponent = "default"): Mix => layer(c, opp)?.[hand] ?? c.hands[hand] ?? FOLD;

export function mainAction(mix: Mix): Action {
  let best: Action = "fold";
  let share = -1;
  for (const a of ACTIONS) if ((mix[a] ?? 0) > share) [best, share] = [a, mix[a] ?? 0];
  return best;
}

/** Combos per action over all 169 hands (1326 in all); `simple` gives each hand wholly to its main action. */
export function totals(c: Chart, opp: Opponent = "default", simple = false): Record<Action, number> {
  const out = Object.fromEntries(ACTIONS.map((a) => [a, 0])) as Record<Action, number>;
  for (const h of HANDS) {
    const mix = mixOf(c, h, opp);
    if (simple) out[mainAction(mix)] += combos(h);
    else for (const a of ACTIONS) out[a] += (combos(h) * (mix[a] ?? 0)) / 100;
  }
  return out;
}

export const hasLayer = (c: Chart, opp: Opponent) => opp === "default" || !!layer(c, opp) && Object.keys(layer(c, opp)!).length > 0;

/** Known actions only, each share 0..100, sum exactly 100. */
export function isMix(m: Record<string, number>): boolean {
  const keys = Object.keys(m);
  if (!keys.length || keys.some((k) => !(ACTIONS as readonly string[]).includes(k))) return false;
  if (Object.values(m).some((v) => typeof v !== "number" || v < 0 || v > 100)) return false;
  return Math.abs(Object.values(m).reduce((a, b) => a + b, 0) - 100) < 1e-9;
}
```

- [ ] **Step 4:** тест проходит.
- [ ] **Step 5: Commit** — `git commit -m "web(ranges): chart model — mixes, opponent layers, totals"`.

### Task 3: Скрипт импорта SPR и `charts.json`

**Files:**
- Create: `web/scripts/ranges-import-spr.mjs`, `web/src/content/learn/ranges/charts.json` (генерируется)
- Test: `web/src/lib/learn/ranges/spr.test.ts`

Сырой файл: `{ source, legend, charts: [{ hero: "BB", vs, stackBb: 40|35|25, openBb: 2|2.5|null, hands: { "AA": ["3bet"], "Q9s": ["3bet","call"], … } }] }`,
метки: `3bet`, `push`, `call`, `fold`, `callFish` (колл против любителя), `foldReg` (фолд против сильного рега).

- [ ] **Step 1: Тест**

```ts
import { describe, expect, it } from "vitest";
import raw from "@/content/learn/ranges/spr-bb-defense.json";
import { fromSpr } from "../../../../scripts/ranges-import-spr.mjs";
import type { Chart } from "./model";

const charts = fromSpr(raw) as Chart[];
const find = (stack: number, villain: string) => charts.find((c) => c.stack === stack && c.villain === villain)!;

describe("fromSpr", () => {
  it("12 charts: BB vs UTG, UTG1, LJ (from MP), HJ, CO, BTN at 40 and 25bb; vs 2.5bb and 35bb dropped", () => {
    expect(charts).toHaveLength(12);
    for (const c of charts) {
      expect([c.hero, c.situation, c.source]).toEqual(["BB", "vsOpen", "spr"]);
      expect([40, 25]).toContain(c.stack);
    }
    expect(charts.map((c) => `${c.stack}${c.villain}`).sort()).toEqual(
      ["25BTN", "25CO", "25HJ", "25LJ", "25UTG", "25UTG1", "40BTN", "40CO", "40HJ", "40LJ", "40UTG", "40UTG1"],
    );
    expect(find(40, "UTG1").hands).toEqual(find(40, "LJ").hands);
  });
  it("BB vs UTG 40bb (vs 2bb): cells as on the PDF page", () => {
    const c = find(40, "UTG");
    expect(c.hands.AA).toEqual({ raise: 100 });
    expect(c.hands.Q9s).toEqual({ raise: 50, call: 50 });
    expect(c.hands.A9o).toEqual({ call: 100 });   // фолд против сильного рега: колл по умолчанию…
    expect(c.vsReg!.A9o).toEqual({ fold: 100 });  // …фолд против рега
    expect(c.hands.K9o).toBeUndefined();          // колл против любителя: фолд по умолчанию…
    expect(c.vsFish!.K9o).toEqual({ call: 100 }); // …колл против любителя
    expect(c.hands["72o"]).toBeUndefined();
    // counts from the PDF: 3-бет 6, 3-бет/колл 5, колл 86, фолд против рега 13, колл против любителя 15, фолд 44
    expect(Object.keys(c.hands)).toHaveLength(6 + 5 + 86 + 13);
    expect(Object.keys(c.vsReg!)).toHaveLength(13);
    expect(Object.keys(c.vsFish!)).toHaveLength(15);
  });
  it("push → allin", () => {
    const c = find(25, "BTN");
    expect(Object.values(c.hands).some((m) => m!.allin === 100)).toBe(true);
  });
});
```

- [ ] **Step 2:** запустить `npx vitest run src/lib/learn/ranges/spr.test.ts` — падает.
- [ ] **Step 3: Скрипт**

```js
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
  return out.fold === 100 ? null : out;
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
```

- [ ] **Step 4:** тест проходит. Затем `cd web && node scripts/ranges-import-spr.mjs` → `charts.json: 12 charts`.
- [ ] **Step 5: Commit** — `git add web/scripts/ranges-import-spr.mjs web/src/lib/learn/ranges/spr.test.ts web/src/content/learn/ranges/charts.json && git commit -m "web(ranges): import SPR BB-defense charts"`.

### Task 4: Каталог чартов и проверка данных

**Files:**
- Create: `web/src/lib/learn/ranges/charts.ts`
- Test: `web/src/lib/learn/ranges/charts.test.ts`

- [ ] **Step 1: Тест** (он же страхует ручные правки `charts.json`)

```ts
import { describe, expect, it } from "vitest";
import { CHARTS, DEFAULT_SPOT, findChart, spotsWith } from "./charts";
import { isHand } from "./hands";
import { POSITIONS, STACKS, isMix } from "./model";

describe("charts.json", () => {
  it("every chart is valid: known stack/positions, villain acts before hero, valid hands and mixes, no duplicates", () => {
    const keys = new Set<string>();
    for (const c of CHARTS) {
      const key = `${c.stack}/${c.situation}/${c.hero}/${c.villain ?? ""}`;
      expect(keys.has(key), key).toBe(false);
      keys.add(key);
      expect(STACKS).toContain(c.stack);
      expect(POSITIONS).toContain(c.hero);
      if (c.situation === "vsOpen") expect(POSITIONS.indexOf(c.villain!), key).toBeLessThan(POSITIONS.indexOf(c.hero));
      else expect(c.villain, key).toBeUndefined();
      for (const layer of [c.hands, c.vsFish ?? {}, c.vsReg ?? {}])
        for (const [h, m] of Object.entries(layer)) {
          expect(isHand(h), `${key} ${h}`).toBe(true);
          expect(isMix(m as Record<string, number>), `${key} ${h} ${JSON.stringify(m)}`).toBe(true);
        }
    }
  });
  it("findChart, spotsWith and the default spot", () => {
    expect(findChart(DEFAULT_SPOT)).toBeDefined();
    expect(findChart({ stack: 100, situation: "vsOpen", hero: "BB", villain: "UTG" })).toBeUndefined();
    expect(spotsWith({ stack: 40, situation: "vsOpen" }).map((c) => c.villain)).toEqual(["UTG", "UTG1", "LJ", "HJ", "CO", "BTN"]);
  });
});
```

- [ ] **Step 2:** запустить — падает.
- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/ranges/charts.ts — the charts shown on /learn/tools/ranges (charts.json; v1 — SPR BB defense).
import data from "@/content/learn/ranges/charts.json";
import { POSITIONS, type Chart, type Spot } from "./model";

export const CHARTS = data.charts as unknown as Chart[];
/** Opens /learn/tools/ranges with no query: 25bb, BB against a button open. */
export const DEFAULT_SPOT: Spot = { stack: 25, situation: "vsOpen", hero: "BB", villain: "BTN" };

export const findChart = (s: Spot): Chart | undefined =>
  CHARTS.find((c) => c.stack === s.stack && c.situation === s.situation && c.hero === s.hero && c.villain === s.villain);

/** Charts matching the given fields, in seat order (hero, then villain). */
export const spotsWith = (s: Partial<Spot>): Chart[] =>
  CHARTS.filter((c) => (Object.keys(s) as (keyof Spot)[]).every((k) => c[k] === s[k])).sort(
    (a, b) => POSITIONS.indexOf(a.hero) - POSITIONS.indexOf(b.hero) || POSITIONS.indexOf(a.villain ?? "UTG") - POSITIONS.indexOf(b.villain ?? "UTG"),
  );
```

- [ ] **Step 4:** тест проходит.
- [ ] **Step 5: Commit** — `git commit -m "web(ranges): chart catalogue and data checks"`.

### Task 5: Спот в URL

**Files:**
- Create: `web/src/lib/learn/ranges/url.ts`
- Test: `web/src/lib/learn/ranges/url.test.ts`

Формат: `?stack=25&sit=vsOpen&hero=BB&vs=UTG&opp=fish` (`opp` — только `fish`/`reg`).

- [ ] **Step 1: Тест**

```ts
import { describe, expect, it } from "vitest";
import { spotFromQuery, spotToQuery } from "./url";

const q = (s: string) => new URLSearchParams(s);

describe("ranges url", () => {
  it("round trip", () => {
    const s = { spot: { stack: 40 as const, situation: "vsOpen" as const, hero: "BB" as const, villain: "UTG" as const }, opp: "fish" as const };
    expect(spotToQuery(s)).toBe("stack=40&sit=vsOpen&hero=BB&vs=UTG&opp=fish");
    expect(spotFromQuery(q(spotToQuery(s)))).toEqual(s);
  });
  it("default opponent is not written", () => {
    expect(spotToQuery({ spot: { stack: 25, situation: "open", hero: "CO" }, opp: "default" })).toBe("stack=25&sit=open&hero=CO");
  });
  it("broken params → null", () => {
    for (const bad of ["", "stack=30&sit=vsOpen&hero=BB&vs=UTG", "stack=25&sit=vsOpen&hero=BB", "stack=25&sit=vsOpen&hero=UTG&vs=BB", "stack=25&sit=open&hero=XX", "stack=25&sit=vsOpen&hero=BB&vs=UTG&opp=shark"])
      expect(spotFromQuery(q(bad)), bad).toBeNull();
  });
});
```

- [ ] **Step 2:** запустить — падает.
- [ ] **Step 3: Реализация**

```ts
// web/src/lib/learn/ranges/url.ts — the chosen spot in the query string. Anything invalid → null (the page opens
// DEFAULT_SPOT); a valid spot with no chart is the page's business, not the parser's.
import { OPPONENTS, POSITIONS, SITUATIONS, STACKS, type Opponent, type Position, type Spot } from "./model";

export const RANGE_KEYS = ["stack", "sit", "hero", "vs", "opp"] as const;
export type RangeState = { spot: Spot; opp: Opponent };

const pos = (v: string | null) => (POSITIONS as readonly string[]).includes(v ?? "") ? (v as Position) : null;

export function spotToQuery({ spot, opp }: RangeState): string {
  const q = new URLSearchParams({ stack: String(spot.stack), sit: spot.situation, hero: spot.hero });
  if (spot.villain) q.set("vs", spot.villain);
  if (opp !== "default") q.set("opp", opp);
  return q.toString();
}

export function spotFromQuery(q: URLSearchParams): RangeState | null {
  const stack = Number(q.get("stack"));
  const situation = q.get("sit");
  const hero = pos(q.get("hero"));
  const opp = q.get("opp") ?? "default";
  if (!(STACKS as readonly number[]).includes(stack) || !(SITUATIONS as readonly string[]).includes(situation ?? "") || !hero) return null;
  if (!(OPPONENTS as readonly string[]).includes(opp)) return null;
  const spot = { stack, situation, hero } as Spot;
  if (situation === "vsOpen") {
    const villain = pos(q.get("vs"));
    if (!villain || POSITIONS.indexOf(villain) >= POSITIONS.indexOf(hero)) return null;
    spot.villain = villain;
  }
  return { spot, opp: opp as Opponent };
}
```

- [ ] **Step 4:** тест проходит.
- [ ] **Step 5: Commit** — `git commit -m "web(ranges): spot in the query string"`.

### Task 6: Регистрация инструмента

**Files:**
- Modify: `web/src/lib/learn/tools/term-tools.ts`, `web/src/lib/learn/tools/term-tools.test.ts`, `web/src/lib/sitemap.test.ts`

- [ ] **Step 1: Тесты** — в `term-tools.test.ts` добавить:

```ts
it("ranges: a tool with its path, example and glossary terms", () => {
  expect(TOOLS).toContain("ranges");
  expect(TOOL_PATH.ranges).toBe("/learn/tools/ranges");
  expect(TOOL_EXAMPLE.ranges).toBe("/learn/tools/ranges?stack=25&sit=vsOpen&hero=BB&vs=BTN");
  for (const slug of ["range", "3-bet", "open-raise", "push-fold"]) expect(TERM_TOOLS[slug]).toBe("ranges");
});
```

  В `sitemap.test.ts`: число в `expect(urls).toHaveLength(28)` → `30` (комментарий `// + 3 tools × 2 locales`),
  список в тесте «lists both tools» → `["/learn/tools/equity", "/learn/tools/icm", "/learn/tools/ranges"]`
  (название теста — «lists every tool …»). Запустить оба файла — падают.
- [ ] **Step 2: Реализация** — в `term-tools.ts`:

```ts
export type Tool = "equity" | "icm" | "ranges";
export const TOOLS: readonly Tool[] = ["equity", "icm", "ranges"];
export const TOOL_PATH: Record<Tool, string> = { equity: "/learn/tools/equity", icm: "/learn/tools/icm", ranges: "/learn/tools/ranges" };
export const TERM_TOOLS: Record<string, Tool> = {
  equity: "equity", outs: "equity", "pot-odds": "equity", icm: "icm", bubble: "icm", chop: "icm",
  range: "ranges", "3-bet": "ranges", "open-raise": "ranges", "push-fold": "ranges",
};
// in TOOL_EXAMPLE:
  ranges: `${TOOL_PATH.ranges}?stack=25&sit=vsOpen&hero=BB&vs=BTN`,
```

  Обновить комментарий над `TOOL_EXAMPLE` (третий пример). Проверить, что `term-tools.test.ts` не требует
  ровно двух инструментов; если требует — поправить число.
- [ ] **Step 3:** `npx vitest run src/lib/learn/tools/term-tools.test.ts src/lib/sitemap.test.ts` — проходит.
  `npx tsc --noEmit` упадёт на отсутствующих текстах только если тексты типизированы — тексты добавляются в Task 7.
- [ ] **Step 4: Commit** — `git commit -m "web(ranges): register the ranges tool (hub, menu, sitemap, glossary)"`.

---

## Фаза 2. Интерфейс

### Task 7: Тексты RU/EN и цвета действий

**Files:**
- Modify: `web/messages/ru.json`, `web/messages/en.json`, `web/src/app/globals.css`

- [ ] **Step 1: Цвета** — в `globals.css`: в `@theme inline` добавить

```css
  --color-act-allin: var(--act-allin);
  --color-act-raise: var(--act-raise);
  --color-act-call: var(--act-call);
  --color-act-fold: var(--act-fold);
```

  в `:root` (светлая тема, значения Doop «social»): `--act-allin: #b0174f; --act-raise: #e8247a; --act-call: #1fa36b; --act-fold: #e4e4e0;`
  в `.dark` (Doop «neon»): `--act-allin: #b0174f; --act-raise: #ff3d8b; --act-call: #35c98a; --act-fold: #231f31;`
- [ ] **Step 2: RU** — в `learn.tools.hub` добавить
  `"ranges": { "name": "Чарты префлопа", "text": "Какие руки играть и как отвечать на рейз — по позициям и стекам." }`,
  в `learn.tools.banner` — `"ranges": { "title": "Посмотрите в чартах", "text": "Какие руки играть в этой ситуации — по позициям и стекам.", "cta": "Открыть чарты" }`,
  и новый блок `learn.tools.ranges`:

```json
{
  "title": "Чарты префлопа",
  "seoTitle": "Чарты префлопа для турниров — защита большого блайнда",
  "description": "Префлоп-чарты для MTT: как защищать большой блайнд против опена с каждой позиции на 40 и 25bb, с поправками против любителей и сильных регуляров.",
  "lead": "С какими руками открываться и как отвечать на чужой рейз — по позициям и стекам. Турнир, 8 игроков за столом.",
  "situation": { "label": "Ситуация", "open": "Опен", "vsOpen": "Против опена", "vs3bet": "Против 3-бета" },
  "stackLabel": "Стек",
  "soon": "скоро",
  "opponent": { "label": "Соперник", "default": "Обычный", "fish": "Любитель", "reg": "Сильный рег" },
  "chain": { "raise": "Рейз 2", "fold": "Фолд", "hero": "Ваш ход", "next": "—", "hint": "Клик по месту меняет спот", "summary": "{villain} рейз 2 · ваш ход на {hero}" },
  "chartTitle": "{hero} против рейза {villain}",
  "chartTitleOpen": "Опен с {hero}",
  "plays": "Играем {pct} рук",
  "hover": "наведите на клетку, чтобы увидеть доли",
  "actions": { "allin": "Олл-ин", "raise": "3-бет", "raiseOpen": "Рейз 2", "call": "Колл", "limp": "Лимп", "fold": "Фолд" },
  "whole": "Весь диапазон",
  "combos": "{n} комбо",
  "suited": "одномастные", "offsuit": "разномастные", "pair": "пара",
  "mixed": "смешанная рука",
  "simple": "По-простому:",
  "simpleText": "чаще {action}. Не хотите смешивать — играйте так всегда.",
  "pure": "Всегда {action}.",
  "mainOnly": "Только главное действие",
  "mainOnlyText": "Каждая рука красится в один цвет — проще запомнить",
  "source": "Чарты: SPR Poker",
  "sourceUrl": "https://youtu.be/HoHpO5SXd68",
  "noChart": "Для этого спота чарта пока нет.",
  "notes": [
    { "title": "Как читать чарт", "text": "Каждая клетка — одна рука. Над диагональю одномастные, под ней разномастные, на диагонали пары. Цвета показывают, как часто рука идёт в каждое действие.", "links": [["Диапазон", "/learn/glossary/range"]] },
    { "title": "Почему против ранних позиций узко", "text": "Первые позиции открываются только сильными руками. Против них слабые коллы доминированы, поэтому больше рук уходит в фолд.", "links": [["3-бет", "/learn/glossary/3-bet"]] },
    { "title": "Любитель и сильный рег", "text": "Против любителя можно защищать шире — он чаще ошибается после флопа. Против сильного рега часть пограничных рук лучше сбросить.", "links": [["Пуш-фолд", "/learn/glossary/push-fold"], ["Калькулятор эквити", "/learn/tools/equity"]] }
  ],
  "faq": [
    { "q": "Откуда эти чарты?", "a": "Чарты защиты большого блайнда — от школы SPR Poker, с их разрешения. Они рассчитаны на ранние и средние стадии турниров." },
    { "q": "Что значит клетка из двух цветов?", "a": "Рука играется по-разному: например, половину раз 3-бет, половину — колл. Ожидания у вариантов близкие; если не хотите смешивать, включите «Только главное действие»." },
    { "q": "Подходят ли чарты для бабла и финалки?", "a": "Нет: ближе к призовым и на финальном столе действует ICM, и играть нужно осторожнее. Эти чарты — для ранних и средних стадий." }
  ]
}
```

- [ ] **Step 3: EN** — то же в `en.json`:
  hub `{ "name": "Preflop charts", "text": "Which hands to play and how to answer a raise — by position and stack." }`,
  banner `{ "title": "See it in the charts", "text": "Which hands to play here — by position and stack.", "cta": "Open the charts" }`,
  `learn.tools.ranges`:

```json
{
  "title": "Preflop charts",
  "seoTitle": "Preflop charts for tournaments — big blind defense",
  "description": "MTT preflop charts: how to defend the big blind against an open from every position at 40 and 25bb, with adjustments against recreational players and strong regs.",
  "lead": "Which hands to open and how to answer a raise — by position and stack. Tournament, 8 players at the table.",
  "situation": { "label": "Situation", "open": "Open", "vsOpen": "Vs open", "vs3bet": "Vs 3-bet" },
  "stackLabel": "Stack",
  "soon": "soon",
  "opponent": { "label": "Opponent", "default": "Typical", "fish": "Recreational", "reg": "Strong reg" },
  "chain": { "raise": "Raise 2", "fold": "Fold", "hero": "Your move", "next": "—", "hint": "Click a seat to change the spot", "summary": "{villain} raises 2 · your move in the {hero}" },
  "chartTitle": "{hero} vs {villain} raise",
  "chartTitleOpen": "Open from {hero}",
  "plays": "Playing {pct} of hands",
  "hover": "hover a cell to see the split",
  "actions": { "allin": "All-in", "raise": "3-bet", "raiseOpen": "Raise 2", "call": "Call", "limp": "Limp", "fold": "Fold" },
  "whole": "Whole range",
  "combos": "{n} combos",
  "suited": "suited", "offsuit": "offsuit", "pair": "pair",
  "mixed": "mixed hand",
  "simple": "Keep it simple:",
  "simpleText": "mostly {action}. If you'd rather not mix, always do that.",
  "pure": "Always {action}.",
  "mainOnly": "Main action only",
  "mainOnlyText": "One colour per hand — easier to remember",
  "source": "Charts: SPR Poker",
  "sourceUrl": "https://youtu.be/HoHpO5SXd68",
  "noChart": "No chart for this spot yet.",
  "notes": [
    { "title": "How to read the chart", "text": "Each cell is one hand. Suited hands above the diagonal, offsuit below, pairs on it. Colours show how often a hand takes each action.", "links": [["Range", "/learn/glossary/range"]] },
    { "title": "Why so tight against early seats", "text": "Early positions open only strong hands. Weak calls against them are dominated, so more hands go into the muck.", "links": [["3-bet", "/learn/glossary/3-bet"]] },
    { "title": "Recreational vs strong reg", "text": "Against a recreational player you can defend wider — they make more mistakes after the flop. Against a strong reg some borderline hands are better folded.", "links": [["Push/fold", "/learn/glossary/push-fold"], ["Equity calculator", "/learn/tools/equity"]] }
  ],
  "faq": [
    { "q": "Where do these charts come from?", "a": "The big blind defense charts are by the SPR Poker school, used with their permission. They are meant for the early and middle stages of tournaments." },
    { "q": "What does a two-colour cell mean?", "a": "The hand is played more than one way — say half the time 3-bet, half the time call. Both choices are close; if you'd rather not mix, turn on «Main action only»." },
    { "q": "Do the charts work on the bubble or at the final table?", "a": "No: near the money and at the final table ICM applies and you should play tighter. These charts are for the early and middle stages." }
  ]
}
```

- [ ] **Step 4:** `npx vitest run` (тесты сообщений, если есть, — зелёные), `npx tsc --noEmit`.
- [ ] **Step 5: Commit** — `git commit -m "web(ranges): RU/EN texts and action colours"`.

### Task 8: Матрица

**Files:**
- Create: `web/src/components/learn/tools/ranges/range-matrix.tsx`

- [ ] **Step 1: Компонент**

```tsx
// The 13×13 range matrix (Doop «чарты префлопа»): each cell split into stripes by action share, most aggressive on the
// left; fold is the quiet ground. `simple` paints each hand in its main action only. Cells are buttons: click/Enter
// selects a hand (the side panel shows it); hover also selects on desktop.
"use client";
import { HANDS, type Hand } from "@/lib/learn/ranges/hands";
import { ACTIONS, mainAction, mixOf, type Action, type Chart, type Opponent } from "@/lib/learn/ranges/model";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const ACT_BG: Record<Action, string> = {
  allin: "bg-act-allin", raise: "bg-act-raise", call: "bg-act-call", limp: "bg-act-call/60", fold: "bg-act-fold",
};

type Props = { chart: Chart; opp: Opponent; simple: boolean; selected: Hand; onSelect: (h: Hand) => void; label: (h: Hand) => string };

export function RangeMatrix({ chart, opp, simple, selected, onSelect, label }: Props) {
  return (
    <div role="grid" aria-rowcount={13} aria-colcount={13} className="grid grid-cols-13 gap-[1.5px] rounded-xl bg-ground p-0.5 md:gap-0.5">
      {HANDS.map((h) => {
        const mix = mixOf(chart, h, opp);
        const shown = simple ? { [mainAction(mix)]: 100 } : mix;
        const folds = (shown.fold ?? 0) === 100;
        return (
          <button
            key={h}
            type="button"
            role="gridcell"
            aria-selected={h === selected}
            aria-label={label(h)}
            onClick={() => onSelect(h)}
            onMouseEnter={() => onSelect(h)}
            className={cn(
              "relative flex aspect-square overflow-hidden rounded-[3px] bg-act-fold md:rounded",
              h === selected && "z-10 outline-2 -outline-offset-1 outline-ink",
              FOCUS_RING,
            )}
          >
            {ACTIONS.filter((a) => a !== "fold" && (shown[a] ?? 0) > 0).map((a) => (
              <i key={a} className={cn("block h-full", ACT_BG[a])} style={{ width: `${shown[a]}%` }} />
            ))}
            <b className={cn("absolute top-px left-0.5 text-[7.5px] font-semibold tracking-[-0.02em] md:top-1 md:left-1.5 md:text-[11.5px]", folds ? "font-medium text-muted-foreground" : "text-ink [text-shadow:0_1px_2px_rgb(0_0_0/.45)]")}>
              {h}
            </b>
          </button>
        );
      })}
    </div>
  );
}
```

  Если в Tailwind v4 нет утилиты `grid-cols-13` по умолчанию — использовать `grid-cols-[repeat(13,minmax(0,1fr))]`.
- [ ] **Step 2:** `npx tsc --noEmit && npm run lint`.
- [ ] **Step 3: Commit** — `git commit -m "web(ranges): range matrix"`.

### Task 9: Цепочка мест, плашки действий, выбранная рука

**Files:**
- Create: `web/src/components/learn/tools/ranges/spot-chain.tsx`, `action-tiles.tsx`, `hand-mix.tsx`

- [ ] **Step 1: `spot-chain.tsx`** — 8 мест (Doop `SpotStep`). Для `vsOpen`: места до героя, кроме опенера, — «Фолд»;
  опенер — «Рейз 2» (розовым); герой — «Ваш ход» (обводка `brand`); после героя — «—» пунктиром с прозрачностью.
  Стек на плашке: `stack`, у SB `stack − 0.5`, у BB `stack − 1` (блайнды уже поставлены). Место кликабельно, если
  `pick(pos)` вернул спот с чартом (иначе `disabled`, `aria-disabled`). На мобильном (`md:hidden`) — сетка из 8
  коротких плашек и строка `chain.summary`; на десктопе (`hidden md:flex`) — плашки со стрелками `›` и подсказкой
  `chain.hint` справа.

```tsx
"use client";
import { useTranslations } from "next-intl";
import { POSITIONS, type Position, type Spot } from "@/lib/learn/ranges/model";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

type State = "fold" | "raise" | "hero" | "next";
const stateOf = (spot: Spot, p: Position): State => {
  const i = POSITIONS.indexOf(p), h = POSITIONS.indexOf(spot.hero);
  if (p === spot.hero) return "hero";
  if (p === spot.villain) return "raise";
  return i < h ? "fold" : "next";
};
const stackOf = (spot: Spot, p: Position) => (p === "SB" ? spot.stack - 0.5 : p === "BB" ? spot.stack - 1 : spot.stack);

/** `pick(p)` → the spot a click on seat p opens, or null when there is no chart for it. */
export function SpotChain({ spot, pick, onPick }: { spot: Spot; pick: (p: Position) => Spot | null; onPick: (s: Spot) => void }) {
  const t = useTranslations("learn.tools.ranges.chain");
  const act = (s: State) => (s === "raise" ? t("raise") : s === "fold" ? t("fold") : s === "hero" ? t("hero") : t("next"));
  const seat = (p: Position, compact: boolean) => {
    const s = stateOf(spot, p);
    const target = pick(p);
    return (
      <button
        key={p}
        type="button"
        disabled={!target}
        onClick={() => target && onPick(target)}
        aria-current={s === "hero" || undefined}
        className={cn(
          "rounded-xl border border-line bg-surface text-left transition-colors enabled:hover:border-brand/45 disabled:cursor-default",
          compact ? "py-[7px] text-center text-[11.5px] font-bold" : "flex min-w-[84px] flex-col gap-[3px] px-3 py-2",
          s === "hero" && "border-brand bg-brand/12",
          s === "raise" && compact && "border-act-raise/45 bg-act-raise/20 text-act-raise",
          s === "next" && "border-dashed opacity-45",
          FOCUS_RING,
        )}
      >
        {compact ? p : (
          <>
            <span className="flex items-baseline justify-between gap-2"><b className="text-13">{p}</b><span className="text-xs-plus text-muted-foreground tabular-nums">{stackOf(spot, p)}</span></span>
            <span className={cn("text-[12.5px]", s === "raise" ? "font-semibold text-act-raise" : s === "hero" ? "font-semibold text-brand-text" : "text-muted-foreground")}>{act(s)}</span>
          </>
        )}
      </button>
    );
  };
  return (
    <>
      <div className="hidden items-center gap-2 md:flex">
        {POSITIONS.map((p, i) => (
          <span key={p} className="flex items-center gap-2">
            {seat(p, false)}
            {i < POSITIONS.length - 1 && <span aria-hidden className="text-sm text-muted-foreground">›</span>}
          </span>
        ))}
        <span className="ml-auto max-w-[160px] text-right text-13 leading-snug text-muted-foreground">{t("hint")}</span>
      </div>
      <div className="md:hidden">
        <div className="grid grid-cols-8 gap-1">{POSITIONS.map((p) => seat(p, true))}</div>
        {spot.villain && <p className="mt-2 text-[12.5px] text-muted-foreground">{t("summary", { villain: spot.villain, hero: spot.hero })}</p>}
      </div>
    </>
  );
}
```

- [ ] **Step 2: `action-tiles.tsx`** — 4 плашки (Doop `ActionTile`): для каждого действия с `totals > 0`, кроме лимпа
  без комбо: цветная полоска 4px слева (`ACT_BG`, у фолда `bg-muted-foreground`), подпись (`actions.*`, у опена
  рейз — `raiseOpen`), процент `n/1326`, `combos`. Проценты — `Intl.NumberFormat(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })`.

```tsx
"use client";
import { useLocale, useTranslations } from "next-intl";
import { ACTIONS, totals, type Action, type Chart, type Opponent } from "@/lib/learn/ranges/model";
import { cn } from "@/lib/utils";
import { ACT_BG } from "./range-matrix";

export const actionLabel = (t: (k: string) => string, a: Action, chart: Chart) =>
  t(a === "raise" && chart.situation === "open" ? "actions.raiseOpen" : `actions.${a}`);

export function ActionTiles({ chart, opp, simple }: { chart: Chart; opp: Opponent; simple: boolean }) {
  const t = useTranslations("learn.tools.ranges");
  const pct = new Intl.NumberFormat(useLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const tot = totals(chart, opp, simple);
  const shown = ACTIONS.filter((a) => a === "fold" || tot[a] > 0);
  return (
    <div className="grid grid-cols-2 gap-2">
      {shown.map((a) => (
        <div key={a} className="relative overflow-hidden rounded-xl bg-surface-2 px-3.5 pt-3.5 pb-3">
          <span aria-hidden className={cn("absolute inset-y-0 left-0 w-1", a === "fold" ? "bg-muted-foreground" : ACT_BG[a])} />
          <div className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">{actionLabel(t, a, chart)}</div>
          <div className="mt-1.5 font-display text-2xl tracking-[-0.03em] tabular-nums">{pct.format((tot[a] / 1326) * 100)}%</div>
          <div className="mt-0.5 text-xs text-muted-foreground">{t("combos", { n: Math.round(tot[a]) })}</div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: `hand-mix.tsx`** — выбранная рука: две `PlayingCard` (из `@/components/learn/playing-card`;
  масти: одномастная — две пики, разномастная — пика и черва, пара — пика и черва; размер `sm`), название руки,
  подпись (`pair` / `suited` / `offsuit` · `combos`), бейдж `mixed`, если действий с долей > 0 больше одного;
  общая полоса долей; строки «действие — дорожка — %» только для долей > 0; внизу `simple` + `simpleText` с
  главным действием в нижнем регистре, либо `pure`, если действие одно.

```tsx
"use client";
import { useTranslations } from "next-intl";
import { PlayingCard } from "@/components/learn/playing-card";
import { combos, type Hand } from "@/lib/learn/ranges/hands";
import { ACTIONS, mainAction, mixOf, type Chart, type Opponent } from "@/lib/learn/ranges/model";
import { cn } from "@/lib/utils";
import { actionLabel } from "./action-tiles";
import { ACT_BG } from "./range-matrix";

export function HandMix({ chart, opp, hand }: { chart: Chart; opp: Opponent; hand: Hand }) {
  const t = useTranslations("learn.tools.ranges");
  const mix = mixOf(chart, hand, opp);
  const parts = ACTIONS.filter((a) => (mix[a] ?? 0) > 0);
  const kind = hand.length === 2 ? "pair" : hand[2] === "s" ? "suited" : "offsuit";
  const main = actionLabel(t, mainAction(mix), chart).toLowerCase();
  const fill = (a: (typeof ACTIONS)[number]) => (a === "fold" ? "bg-muted-foreground" : ACT_BG[a]);
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 md:p-[18px]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex gap-1">
            <PlayingCard rank={hand[0]} suit="spades" size="sm" />
            <PlayingCard rank={hand[1]} suit={kind === "suited" ? "spades" : "hearts"} size="sm" />
          </span>
          <div>
            <h3 className="font-display text-lg md:text-xl">{hand}</h3>
            <span className="text-xs text-muted-foreground">{t(kind)} · {t("combos", { n: combos(hand) })}</span>
          </div>
        </div>
        {parts.length > 1 && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs text-muted-foreground">{t("mixed")}</span>}
      </div>
      <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-surface-2">
        {parts.map((a) => <i key={a} className={cn("block h-full", a === "fold" ? "bg-surface-2" : ACT_BG[a])} style={{ width: `${mix[a]}%` }} />)}
      </div>
      <div className="mt-3">
        {parts.map((a) => (
          <div key={a} className="grid h-[30px] grid-cols-[70px_minmax(0,1fr)_44px] items-center gap-2.5 text-[13.5px]">
            <span>{actionLabel(t, a, chart)}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2"><i className={cn("block h-full rounded-full", fill(a))} style={{ width: `${mix[a]}%` }} /></span>
            <em className="text-right font-semibold not-italic tabular-nums">{Math.round(mix[a]!)}%</em>
          </div>
        ))}
      </div>
      <p className="mt-3.5 border-t border-line pt-3.5 text-[13.5px] leading-relaxed text-ink/80">
        {parts.length > 1 ? <><b className="text-ink">{t("simple")}</b> {t("simpleText", { action: main })}</> : t("pure", { action: main })}
      </p>
    </div>
  );
}
```

  Перед вставкой проверить пропсы `PlayingCard` в `web/src/components/learn/playing-card.tsx` (имена `rank`/`suit`/`size`,
  формат ранга `"T"` или `"10"`) и подогнать вызов.
- [ ] **Step 4:** `npx tsc --noEmit && npm run lint`.
- [ ] **Step 5: Commit** — `git commit -m "web(ranges): spot chain, action tiles, hand panel"`.

### Task 10: Экран и страница

**Files:**
- Create: `web/src/components/learn/tools/ranges/ranges-view.tsx`, `web/src/app/[locale]/learn/tools/ranges/page.tsx`

- [ ] **Step 1: `ranges-view.tsx`** — клиентский экран:
  - состояние `RangeState` из `spotFromQuery(useSearchParams)`; если `null` или для спота нет чарта — `{ spot: DEFAULT_SPOT, opp: "default" }`;
    если у чарта нет слоя выбранного соперника — `opp = "default"`;
  - `useQuerySync(normal === DEFAULT_QUERY ? "" : normal, RANGE_KEYS)` (из `@/lib/learn/tools/use-query-sync`), где
    `DEFAULT_QUERY = spotToQuery({ spot: DEFAULT_SPOT, opp: "default" })`;
  - сверху справа (на мобильном — во всю ширину под заголовком страницы) два сегмента (`Chip` из `@/components/ui/chip`,
    как пресеты в `icm-view.tsx`): ситуация `open | vsOpen | vs3bet` — пункты без чартов (`spotsWith({ situation }).length === 0`,
    и всегда `vs3bet`) неактивны с припиской `soon`; стек `100 | 40 | 25 | 15` — неактивны стеки без чартов в текущей
    ситуации. Смена стека/ситуации → первый спот из `spotsWith`, который совпадает с текущими героем и опенером, иначе первый;
  - `SpotChain` с `pick(p)`: если `p` раньше героя — спот с `villain = p`; иначе спот с `hero = p` (и тем же опенером,
    если он раньше `p`); вернуть его, только если `findChart` его находит;
  - сегмент «Соперник» (`opponent.*`) — только пункты, для которых `hasLayer(chart, opp)`; скрыт, если слоёв нет;
  - сетка `lg:grid-cols-[700px_minmax(0,1fr)]`: слева панель с заголовком (`chartTitle` / `chartTitleOpen`), строкой
    `plays` (процент = 100 − фолд, одна цифра после запятой) + `hover` (только `md:`), легендой (цветные квадраты для
    действий, которые есть в чарте, и фолд с обводкой) и `RangeMatrix`; под матрицей, если `chart.source === "spr"`,
    ссылка `source` → `sourceUrl` (`target="_blank" rel="noopener"`, мелким `text-muted-foreground`);
    справа колонка: панель «Весь диапазон» (`whole` + `ActionTiles`), `HandMix`, панель тумблера `mainOnly`
    (кнопка-переключатель `role="switch" aria-checked`, вид как Doop `Toggle`);
  - выбранная рука по умолчанию — первая смешанная рука чарта в порядке `HANDS`, иначе `AA`; при смене спота остаётся
    прежняя рука.

  Подписи клеток для `aria-label`: `${hand}: ${доли через запятую}` (например «AJs: Олл-ин 35%, Колл 50%, Фолд 15%»).
- [ ] **Step 2: Страница**

```tsx
// /learn/tools/ranges — preflop charts. The frame (breadcrumb, h1, notes, FAQ, JSON-LD) is ToolPage; the chart is
// client-side (ranges-view.tsx).
import type { Metadata } from "next";
import { RangesView } from "@/components/learn/tools/ranges/ranges-view";
import { ToolPage, toolMetadata } from "@/components/learn/tools/tool-page";
import type { Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return toolMetadata("ranges", (await params).locale as Locale);
}

export default async function RangesPage({ params }: Props) {
  return (
    <ToolPage tool="ranges" locale={(await params).locale as Locale}>
      <RangesView />
    </ToolPage>
  );
}
```

  JSON-LD `WebApplication` из `ToolPage` подходит и для чартов — оставить как есть.
- [ ] **Step 3:** `npx vitest run && npx tsc --noEmit && npm run lint` — зелёное.
- [ ] **Step 4: Commit** — `git commit -m "web(ranges): preflop charts page"`.

---

## Фаза 3. Проверка

### Task 11: Проверка в браузере

- [ ] `npm run dev`; Chrome на 1280 и 390, обе локали:
  - `/ru/learn/tools/ranges` открывает 25bb ББ против BTN, URL без параметров; клик по UTG в цепочке → ББ против UTG,
    URL `?stack=25&sit=vsOpen&hero=BB&vs=UTG`; «40bb» — тот же опенер на 40bb; 100bb и 15bb, «Опен» и «Против 3-бета» неактивны с «скоро»;
  - 40bb ББ против UTG сверить с PDF-страницей «BB vs UTG в стеках 40bb (vs 2bb)»: Q9s/J9s/T9s/A5s/A4s пополам
    3-бет/колл, AA/AKs/AKo/KK/QQ/JJ 3-бет; «Любитель» — K9o, Q9o, J9o, A7o… становятся коллом; «Сильный рег» —
    A9o, A8o, T4s… уходят в фолд;
  - итоговые плашки в сумме 100%, комбо в сумме 1326; «Только главное действие» перекрашивает половинчатые клетки;
  - выбранная рука по наведению/клику и с клавиатуры (Tab до клетки, Enter);
  - хаб `/learn#tools` — третья карточка «Чарты префлопа»; меню «Обучение → Калькуляторы» — третий пункт;
    глоссарий `/ru/learn/glossary/3-bet` — баннер ведёт на 25bb ББ против BTN;
  - ссылка «Чарты: SPR Poker» открывается в новой вкладке; консоль без ошибок.
- [ ] Сверить экран с Doop-кадрами `NZDaO2VO59` и `C19b2e1BbD` (`get_frame_screenshot`), поправить расхождения.
- [ ] Финал: `cd web && npx vitest run && npx tsc --noEmit && npm run lint && npm run build`.
- [ ] Commit поправок; PR — по запросу владельца (после или вместе с `feat/poker-tools`).
