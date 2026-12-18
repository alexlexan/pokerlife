# Стратегия (/learn/strategy) — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** раздел «Стратегия» в «Обучении»: хаб `/learn/strategy` и 18 статей RU+EN, которые по построению не противоречат нашим чартам, глоссарию и правилам.

**Architecture:** статьи — TS-модули в `web/src/content/learn/strategy/{ru,en}/<slug>.ts` (как правила игр), свой реестр и загрузчик. Загрузчик подставляет цифры из `charts.json` вместо токенов `{{open:100:BTN}}` и считает доли для блока `openTable`; утверждения статьи (`claims`) сверяет с чартами, комбинаторикой, эквити- и ICM-калькуляторами тест. Страницы — статические маршруты Next, вид — `LearnPageView` с новыми слотами.

**Tech Stack:** Next.js 16 (App Router, `next-intl`), TypeScript, Tailwind v4, Vitest. Спека: `docs/superpowers/specs/2026-12-18-learn-strategy-design.md`. Макеты: Doop `HrKSSEzZ5T` (хаб), `v1YALQXqSr` (статья).

**Где работать:** worktree `/Users/aleks/Documents/PokerLife-strategy`, ветка `feat/learn-strategy` (main не трогать — там ньюсрум). Перед первым запуском тестов: `cd web && npm ci`. Тесты: `cd web && npx vitest run <путь>`; всё: `npm test`; типы: `npx tsc --noEmit`; линт: `npm run lint`.

---

## Карта файлов

| Файл | Что делает |
|---|---|
| `web/src/content/learn/types.ts` (изм.) | блоки `tool`, `openTable` |
| `web/src/content/learn/strategy/types.ts` | `StrategyPage`, `StrategyGroup`, `Claim`, `StrategyHub` |
| `web/src/lib/learn/strategy/chart-facts.ts` | доля опена и размер рейза из `CHARTS` |
| `web/src/lib/learn/strategy/tokens.ts` | `{{open:…}}`, `{{raise:…}}` → текст; обход всех строк страницы |
| `web/src/lib/learn/strategy/claims.ts` | `checkClaim()` для всех видов утверждений |
| `web/src/content/learn/strategy/registry.ts` | список статей, путь новичка, загрузчики |
| `web/src/content/learn/strategy/{ru,en}/hub.ts` | тексты хаба |
| `web/src/content/learn/strategy/{ru,en}/<slug>.ts` | статьи |
| `web/src/content/learn/strategy/strategy.test.ts` | паритет, токены, claims, термины, ссылки, длина title |
| `web/src/components/learn/strategy-card.tsx` | `StrategyCard` |
| `web/src/components/learn/blocks.tsx` (изм.) | `Takeaways`, `ToolCard`, `OpenTable`, рендер блоков `tool` и `openTable` |
| `web/src/components/learn/learn-page-view.tsx` (изм.) | слоты: крошка, эйброу, после лида, в сайдбаре, после FAQ, свой «Читайте также» |
| `web/src/components/learn/strategy-path.tsx` | «Путь новичка»: карточка в сайдбаре и блок «Дальше» |
| `web/src/app/[locale]/learn/strategy/page.tsx` | хаб |
| `web/src/app/[locale]/learn/strategy/level-filter.tsx` | клиентский фильтр уровня |
| `web/src/app/[locale]/learn/strategy/[slug]/page.tsx` | статья |
| `web/src/app/[locale]/learn/strategy/[slug]/opengraph-image.tsx` | OG-карточка статьи |
| `web/src/components/learn-nav.ts` (изм.) | пункт меню «Стратегия» |
| `web/src/app/[locale]/learn/page.tsx` (изм.) | блок «Стратегия» на хабе обучения |
| `web/src/lib/sitemap.ts` (изм.) | хаб и статьи в learn-sitemap |
| `web/src/app/[locale]/learn/glossary/[term]/page.tsx` (изм.) | «Подробнее в стратегии» |
| `web/messages/{ru,en}.json` (изм.) | неймспейс `strategy`, `nav.learnStrategy` |

---

### Task 0: Мобильные макеты (Doop)

Без кода. Холст `xokAQoqFkI`, страница «Обучение» (`fBv7z_R4-A`). Правило памяти «Doop: real layout»: 390 + `MobileHeader` + `TabBar`.

- [ ] **Step 1:** `get_guide doop-instructions`, `get_canvas` (agent_name `Claude`).
- [ ] **Step 2:** кадр «Стратегия — главная раздела (mobile)», x=44800, y=9200, 390 шир.: шапка, фильтр уровня — горизонтальная прокрутка `SegItem`, «С чего начать» — вертикальный список `StrategyCard`, группы — одна колонка, инструменты — `ToolCard` столбиком.
- [ ] **Step 3:** кадр «Стратегия — статья «Позиции» (mobile)», x=46200, y=9200: оглавление — выпадающий список (как у правил, `loOF3pJNHP`), «Главное», `PokerTable layout="compact"` + `TableSeat size="sm"`, таблица опенов — карточками, «Путь новичка» — блок перед «Читайте также». Тексты — из десктопного кадра `v1YALQXqSr` (они уже сверены с чартами).
- [ ] **Step 4:** `get_frame_screenshot` обоих, правки, показать владельцу. Дальше — только после «ок».

---

### Task 1: Типы

**Files:**
- Modify: `web/src/content/learn/types.ts` (union `Block`)
- Create: `web/src/content/learn/strategy/types.ts`

- [ ] **Step 1: Блоки в `types.ts`.** В конец union `Block` (после `quotes`) добавить:

```ts
  /** Карточка инструмента (ToolCard): `href` — пресет (`/learn/tools/ranges?stack=100&sit=open&hero=UTG`), иначе TOOL_PATH. */
  | { t: "tool"; tool: "equity" | "icm" | "ranges"; text: Rich; href?: string }
  /** Опен-рейзы по позициям. `pct` не пишется руками: его ставит загрузчик стратегии из charts.json. */
  | { t: "openTable"; stack: 100 | 40 | 25 | 15; rows: { hero: "UTG" | "UTG1" | "LJ" | "HJ" | "CO" | "BTN" | "SB"; note: Rich; pct?: number }[] };
```

(Литеральные типы вместо импорта `Stack`/`Position` из `lib/learn/ranges/model.ts`: `content/learn/types.ts` не тянет зависимости из `lib`.)

- [ ] **Step 2: `strategy/types.ts`:**

```ts
// web/src/content/learn/strategy/types.ts — «Стратегия»: статьи и хаб. RU и EN одной статьи — одна структура
// (strategy.test.ts), различаются только строки.
import type { Action, Spot } from "@/lib/learn/ranges/model";
import type { LearnPage, Rich } from "../types";

export type StrategyGroup = "basics" | "streets" | "tournaments" | "mind";
export const STRATEGY_GROUPS: readonly StrategyGroup[] = ["basics", "streets", "tournaments", "mind"];

/** Факт, на котором держится текст; strategy.test.ts проверяет каждый (lib/learn/strategy/claims.ts). */
export type Claim =
  | { kind: "chart"; spot: Spot; hand: string; action: Action }
  | { kind: "outs"; outs: number; from: "flop" | "turn"; to: "next" | "river"; pct: number }
  | { kind: "combos"; hand: string | "pair"; oneIn: number }
  | { kind: "equity"; hands: string[]; board?: string; pct: number[] }
  | { kind: "icm"; stacks: number[]; payouts: number[]; equity: number[] };

export interface StrategyPage extends Omit<LearnPage, "tile" | "related"> {
  group: StrategyGroup;
  /** «Главное» после лида, 3–5 пунктов. */
  takeaways: Rich[];
  /** Строка карточки (хаб, «Читайте также», «Подробнее в стратегии» в глоссарии). */
  card: string;
  /** 3 статьи стратегии. */
  related: string[];
  /** Слаги терминов глоссария, которые статья объясняет (их страницы ссылаются сюда). */
  terms: string[];
  claims: Claim[];
  /** «Источники и проверка» в конце статьи. */
  sources: Rich[];
}

export interface StrategyHub {
  h1: string;
  lead: Rich;
  stats: { value: string; label: string }[];
  start: { title: string; note: string };
  groups: Record<Exclude<StrategyGroup, "basics">, { title: string; lead: string }>;
  tools: { title: string; note: string; items: { tool: "equity" | "icm" | "ranges"; kind: string; name: string; text: string }[] };
  seo: { title: string; description: string };
}
```

- [ ] **Step 3:** `cd web && npx tsc --noEmit` → без ошибок (новые блоки ещё нигде не рендерятся — `switch` в `blocks.tsx` без `default`-проверки исчерпанности; если tsc ругается на исчерпанность, это закроет Task 6).
- [ ] **Step 4:** коммит `feat(learn): strategy types and tool/openTable blocks`.

---

### Task 2: Цифры из чартов

**Files:**
- Create: `web/src/lib/learn/strategy/chart-facts.ts`
- Test: `web/src/lib/learn/strategy/chart-facts.test.ts`

- [ ] **Step 1: Тест (падает):**

```ts
// web/src/lib/learn/strategy/chart-facts.test.ts
import { describe, expect, it } from "vitest";
import { openShare, raiseTo } from "./chart-facts";

describe("chart facts — what the charts page shows (charts.json, amateur)", () => {
  it("open share by position at 100bb", () => {
    expect(openShare(100, "UTG")).toBe(14);
    expect(openShare(100, "HJ")).toBe(25);
    expect(openShare(100, "CO")).toBe(35);
    expect(openShare(100, "BTN")).toBe(46);
  });
  it("open size", () => {
    expect(raiseTo(100, "UTG")).toBe(2.1);
    expect(raiseTo(100, "BTN")).toBe(2.5);
  });
  it("throws on a spot with no chart", () => {
    expect(() => openShare(100, "BB" as never)).toThrow(/no chart/);
  });
});
```

(Цифры проверены по `charts.json` 2026-12-18: UTG 14,0 · HJ 25,2 · CO 34,5 · BTN 46,0. Если владелец поменяет чарты — обновить тест, а статьи обновятся сами.)

- [ ] **Step 2:** `npx vitest run src/lib/learn/strategy/chart-facts.test.ts` → FAIL (модуля нет).
- [ ] **Step 3: Реализация:**

```ts
// web/src/lib/learn/strategy/chart-facts.ts — numbers the strategy articles quote, taken from the same charts the
// /learn/tools/ranges page shows (CHARTS = charts.json, default opponent), so an article can't disagree with them.
import { findChart } from "@/lib/learn/ranges/charts";
import { totals, type Position, type Stack } from "@/lib/learn/ranges/model";

const ALL = 1326;

function openChart(stack: Stack, hero: Position) {
  const c = findChart({ stack, situation: "open", hero });
  if (!c) throw new Error(`no chart: open ${stack}bb ${hero}`);
  return c;
}

/** Share of all 1326 combos opened (raise + all-in), whole percent. */
export function openShare(stack: Stack, hero: Position): number {
  const t = totals(openChart(stack, hero));
  return Math.round(((t.raise + t.allin) / ALL) * 100);
}

/** Open size in bb (charts without raiseTo open 2bb). */
export const raiseTo = (stack: Stack, hero: Position): number => openChart(stack, hero).raiseTo ?? 2;
```

- [ ] **Step 4:** тест → PASS. Если `openShare(100,"CO")` даёт 34 (округление 34,5): проверить `totals` — смешанные руки дают дробные комбо; ожидание в тесте поправить на фактическое и записать в комментарий теста, откуда цифра.
- [ ] **Step 5:** коммит `feat(learn): strategy chart facts from charts.json`.

---

### Task 3: Токены в тексте

**Files:**
- Create: `web/src/lib/learn/strategy/tokens.ts`
- Test: `web/src/lib/learn/strategy/tokens.test.ts`

- [ ] **Step 1: Тест (падает):**

```ts
import { describe, expect, it } from "vitest";
import { mapStrings, resolveTokens, tokensIn } from "./tokens";

describe("strategy tokens", () => {
  it("open share and raise size, per locale", () => {
    expect(resolveTokens("С баттона — {{open:100:BTN}} рук", "ru")).toBe("С баттона — 46% рук");
    expect(resolveTokens("рейз до {{raise:100:BTN}}", "ru")).toBe("рейз до 2,5 бб");
    expect(resolveTokens("raise to {{raise:100:BTN}}", "en")).toBe("raise to 2.5bb");
    expect(resolveTokens("{{raise:100:SB}}", "en")).toBe("3.5bb");
  });
  it("leaves cards and links alone", () => {
    expect(resolveTokens("{Ah} [x](/learn/omaha)", "ru")).toBe("{Ah} [x](/learn/omaha)");
  });
  it("throws on an unknown token", () => {
    expect(() => resolveTokens("{{open:100:XX}}", "ru")).toThrow();
    expect(() => resolveTokens("{{nope:1}}", "ru")).toThrow(/token/);
  });
  it("lists tokens and maps every string of an object", () => {
    expect(tokensIn("a {{open:100:UTG}} b {{raise:100:CO}}")).toEqual(["{{open:100:UTG}}", "{{raise:100:CO}}"]);
    expect(mapStrings({ a: ["x", { b: "y" }], n: 1 }, (s) => s.toUpperCase())).toEqual({ a: ["X", { b: "Y" }], n: 1 });
  });
});
```

(Проверить в `charts.json`, что у SB 100bb `raiseTo` = 3.5; если иначе — поправить ожидание.)

- [ ] **Step 2:** тест → FAIL.
- [ ] **Step 3: Реализация:**

```ts
// web/src/lib/learn/strategy/tokens.ts — {{open:100:BTN}} → «46%», {{raise:100:BTN}} → «2,5 бб» / «2.5bb».
// Double braces never clash with inline cards ({Ah}) in splitRich. Unknown token → throw (the content test fails).
import { POSITIONS, STACKS, type Position, type Stack } from "@/lib/learn/ranges/model";
import type { Locale } from "@/lib/seo";
import { openShare, raiseTo } from "./chart-facts";

const TOKEN = /\{\{([^}]*)\}\}/g;

const num = (n: number, locale: Locale) => (locale === "ru" ? String(n).replace(".", ",") : String(n));

function value(body: string, locale: Locale): string {
  const [kind, stackRaw, hero] = body.split(":");
  const stack = Number(stackRaw) as Stack;
  if (!STACKS.includes(stack) || !POSITIONS.includes(hero as Position)) throw new Error(`bad token {{${body}}}`);
  if (kind === "open") return `${openShare(stack, hero as Position)}%`;
  if (kind === "raise") return locale === "ru" ? `${num(raiseTo(stack, hero as Position), locale)} бб` : `${num(raiseTo(stack, hero as Position), locale)}bb`;
  throw new Error(`bad token {{${body}}}`);
}

export const resolveTokens = (s: string, locale: Locale) => s.replace(TOKEN, (_, body: string) => value(body, locale));

export const tokensIn = (s: string) => [...s.matchAll(TOKEN)].map((m) => m[0]);

/** A deep copy of `x` with `f` applied to every string. */
export function mapStrings<T>(x: T, f: (s: string) => string): T {
  if (typeof x === "string") return f(x) as T;
  if (Array.isArray(x)) return x.map((v) => mapStrings(v, f)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mapStrings(v, f)])) as T;
  return x;
}
```

- [ ] **Step 4:** тест → PASS. **Step 5:** коммит `feat(learn): strategy chart tokens`.

---

### Task 4: Проверка утверждений (`claims`)

**Files:**
- Create: `web/src/lib/learn/strategy/claims.ts`
- Test: `web/src/lib/learn/strategy/claims.test.ts`

- [ ] **Step 1: Тест (падает):**

```ts
import { describe, expect, it } from "vitest";
import { checkClaim } from "./claims";

describe("checkClaim", () => {
  it("chart: K9o folds from CO, raises from BTN at 100bb (charts.json)", () => {
    expect(checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "CO" }, hand: "K9o", action: "fold" }).ok).toBe(true);
    expect(checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "BTN" }, hand: "K9o", action: "raise" }).ok).toBe(true);
    const bad = checkClaim({ kind: "chart", spot: { stack: 100, situation: "open", hero: "CO" }, hand: "K9o", action: "raise" });
    expect(bad).toEqual({ ok: false, actual: "fold" });
  });
  it("outs: flush draw 9 outs", () => {
    expect(checkClaim({ kind: "outs", outs: 9, from: "flop", to: "next", pct: 19 }).ok).toBe(true); // 19.1
    expect(checkClaim({ kind: "outs", outs: 9, from: "turn", to: "next", pct: 20 }).ok).toBe(true); // 19.6
    expect(checkClaim({ kind: "outs", outs: 9, from: "flop", to: "river", pct: 35 }).ok).toBe(true); // 35.0
    expect(checkClaim({ kind: "outs", outs: 9, from: "turn", to: "next", pct: 19 }).ok).toBe(false);
  });
  it("combos: AA 1 in 221, any pair 1 in 17", () => {
    expect(checkClaim({ kind: "combos", hand: "AA", oneIn: 221 }).ok).toBe(true);
    expect(checkClaim({ kind: "combos", hand: "pair", oneIn: 17 }).ok).toBe(true);
    expect(checkClaim({ kind: "combos", hand: "AKs", oneIn: 332 }).ok).toBe(true);
  });
  it("equity: AK suited vs queens on K♥ T♠ 4♠ (the equity test's numbers)", () => {
    expect(checkClaim({ kind: "equity", hands: ["As Ks", "Qh Qd"], board: "Kh Ts 4s", pct: [93, 7] }).ok).toBe(true);
  });
  it("icm: equal stacks share equally", () => {
    expect(checkClaim({ kind: "icm", stacks: [100, 100], payouts: [70, 30], equity: [50, 50] }).ok).toBe(true);
  });
});
```

Перед шагом 3 посчитать эквити AsKs vs QhQd на Kh Ts 4s калькулятором (`equityExact`) и вписать фактические округлённые проценты вместо `[93, 7]`, если они другие.

- [ ] **Step 2:** тест → FAIL.
- [ ] **Step 3: Реализация:**

```ts
// web/src/lib/learn/strategy/claims.ts — checks a strategy article's facts against the charts, combinatorics and our
// own calculators, so the text can't drift from what the rest of /learn shows. Used by strategy.test.ts.
import type { Claim } from "@/content/learn/strategy/types";
import { findChart } from "@/lib/learn/ranges/charts";
import { combos, isHand } from "@/lib/learn/ranges/hands";
import { mainAction, mixOf } from "@/lib/learn/ranges/model";
import { indexOf } from "@/lib/learn/tools/deck";
import { equityExact } from "@/lib/learn/tools/equity";
import { icm } from "@/lib/learn/tools/icm";

export type ClaimResult = { ok: boolean; actual: string };
const cards = (s: string) => (s ? s.split(" ").map(indexOf) : []);
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
const round1 = (x: number) => Math.round(x * 10) / 10;

export function checkClaim(c: Claim): ClaimResult {
  switch (c.kind) {
    case "chart": {
      const chart = findChart(c.spot);
      if (!chart || !isHand(c.hand)) return { ok: false, actual: chart ? `bad hand ${c.hand}` : "no chart" };
      const a = mainAction(mixOf(chart, c.hand));
      return { ok: a === c.action, actual: a };
    }
    case "outs": {
      const unseen = c.from === "flop" ? 47 : 46;
      const miss = (unseen - c.outs) / unseen;
      const p = c.from === "flop" && c.to === "river" ? 1 - miss * ((unseen - 1 - c.outs) / (unseen - 1)) : 1 - miss;
      return { ok: near(p * 100, c.pct, 0.5), actual: `${round1(p * 100)}%` };
    }
    case "combos": {
      const n = c.hand === "pair" ? 78 : isHand(c.hand) ? combos(c.hand) : 0;
      if (!n) return { ok: false, actual: `bad hand ${c.hand}` };
      const oneIn = Math.round(1326 / n);
      return { ok: oneIn === c.oneIn, actual: `1 in ${oneIn}` };
    }
    case "equity": {
      const rows = equityExact("nlh", c.hands.map(cards), cards(c.board ?? "")).rows;
      const pct = rows.map((r) => r.equity * 100);
      return { ok: pct.length === c.pct.length && pct.every((p, i) => near(p, c.pct[i], 1)), actual: pct.map(round1).join(" / ") };
    }
    case "icm": {
      const eq = icm(c.stacks, c.payouts);
      return { ok: eq.length === c.equity.length && eq.every((v, i) => near(v, c.equity[i], Math.max(0.005 * c.equity[i], 0.01))), actual: eq.map(round1).join(" / ") };
    }
  }
}
```

- [ ] **Step 4:** тест → PASS (если `equityExact` на префлопе без борда медленный — в статьях считать эквити только с флопа; тест сейчас с флопом).
- [ ] **Step 5:** коммит `feat(learn): strategy claims checker`.

---

### Task 5: Реестр, загрузчик, тексты хаба

**Files:**
- Create: `web/src/content/learn/strategy/registry.ts`, `web/src/content/learn/strategy/{ru,en}/hub.ts`
- Test: `web/src/content/learn/strategy/registry.test.ts`

- [ ] **Step 1: Тест (падает):**

```ts
import { describe, expect, it } from "vitest";
import { STRATEGY, STRATEGY_PATH, loadStrategy, loadStrategyHub } from "./registry";

describe("strategy registry", () => {
  it("path is the basics in order, all of them live", () => {
    for (const s of STRATEGY_PATH) expect(STRATEGY.find((x) => x.slug === s)?.group).toBe("basics");
  });
  it("unknown slug or locale → null", async () => {
    expect(await loadStrategy("ru", "nope")).toBeNull();
    expect(await loadStrategy("de", "positions")).toBeNull();
  });
  it("loaded page has no tokens left and openTable rows have pct", async () => {
    for (const { slug } of STRATEGY) {
      const p = (await loadStrategy("ru", slug))!;
      expect(JSON.stringify(p)).not.toMatch(/\{\{/);
      for (const s of p.sections) for (const b of s.blocks) if (b.t === "openTable") for (const r of b.rows) expect(r.pct).toBeGreaterThan(0);
    }
  });
  it("hub loads in both locales", async () => {
    expect((await loadStrategyHub("ru"))?.h1).toBeTruthy();
    expect((await loadStrategyHub("en"))?.h1).toBeTruthy();
  });
});
```

- [ ] **Step 2:** FAIL.
- [ ] **Step 3: `registry.ts`:**

```ts
// web/src/content/learn/strategy/registry.ts — the strategy articles that are live. An article is live when it is
// listed here AND ru/<slug>.ts + en/<slug>.ts exist. Add articles here as each batch is written (spec: the 18 slugs).
// loadStrategy returns the page as the site shows it: chart tokens resolved, openTable shares computed.
import { routing } from "@/i18n/routing";
import { openShare } from "@/lib/learn/strategy/chart-facts";
import { mapStrings, resolveTokens } from "@/lib/learn/strategy/tokens";
import type { Locale } from "@/lib/seo";
import type { StrategyGroup, StrategyHub, StrategyPage } from "./types";

// Empty until Task 12 adds { slug: "positions", group: "basics" }.
export const STRATEGY: readonly { slug: string; group: StrategyGroup }[] = [];
export const STRATEGY_SLUGS: readonly string[] = STRATEGY.map((s) => s.slug);
/** «Путь новичка», по порядку; только живые статьи. */
export const STRATEGY_PATH: readonly string[] = ["positions", "starting-hands", "odds-and-outs", "bankroll", "player-types"].filter((s) =>
  STRATEGY_SLUGS.includes(s),
);

const isLocale = (l: string): l is Locale => (routing.locales as readonly string[]).includes(l);

/** The article as written (tokens unresolved) — for the content tests. */
export async function loadStrategyRaw(locale: string, slug: string): Promise<StrategyPage | null> {
  if (!isLocale(locale) || !STRATEGY_SLUGS.includes(slug)) return null;
  return ((await import(`./${locale}/${slug}`)) as { default: StrategyPage }).default;
}

export async function loadStrategy(locale: string, slug: string): Promise<StrategyPage | null> {
  const raw = await loadStrategyRaw(locale, slug);
  if (!raw || !isLocale(locale)) return null;
  const page = mapStrings(raw, (s) => resolveTokens(s, locale));
  for (const s of page.sections)
    for (const b of s.blocks) if (b.t === "openTable") for (const r of b.rows) r.pct = openShare(b.stack, r.hero);
  return page;
}

export async function loadStrategyHub(locale: string): Promise<StrategyHub | null> {
  if (!isLocale(locale)) return null;
  return ((await import(`./${locale}/hub`)) as { default: StrategyHub }).default;
}

/** Live articles as cards (hub, «Читайте также», glossary backlinks), in registry order. */
export async function loadStrategyCards(locale: string, slugs: readonly string[] = STRATEGY_SLUGS) {
  const pages = await Promise.all(slugs.map((s) => loadStrategy(locale, s)));
  return pages.flatMap((p) => (p ? [{ slug: p.slug, group: p.group, title: p.title, card: p.card, level: p.level, minutes: p.minutes, terms: p.terms }] : []));
}
export type StrategyCardData = Awaited<ReturnType<typeof loadStrategyCards>>[number];
```

- [ ] **Step 4: `ru/hub.ts`** (тексты из макета `HrKSSEzZ5T`; число статей — не строкой, его считает страница):

```ts
import type { StrategyHub } from "../types";

const hub: StrategyHub = {
  h1: "Как играть не только по правилам, но и в плюс",
  lead: "От позиций и стартовых рук до ICM и пуш-фолда — с примерами раздач на столе, цифрами из наших [чартов префлопа](/learn/tools/ranges) и ссылками на калькуляторы.",
  stats: [{ value: "4", label: "темы: основы, игра по улицам, турниры, голова" }],
  start: { title: "С чего начать", note: "Путь новичка · по порядку" },
  groups: {
    streets: { title: "Префлоп и постфлоп", lead: "Как разыгрывать руку по улицам: когда ставить, каким размером и когда отпускать." },
    tournaments: { title: "Турниры", lead: "Стадии MTT, давление баббла и игра коротким стеком." },
    mind: { title: "Голова", lead: "То, что не видно в чартах." },
  },
  tools: {
    title: "Проверьте на практике",
    note: "Инструменты",
    items: [
      { tool: "equity", kind: "Калькулятор", name: "Эквити", text: "Сколько процентов у вашей руки против руки соперника." },
      { tool: "icm", kind: "Калькулятор", name: "ICM", text: "Сколько стоят ваши фишки в деньгах на финалке." },
      { tool: "ranges", kind: "Чарты", name: "Префлоп", text: "Какие руки открывать с каждой позиции." },
    ],
  },
  seo: {
    title: "Стратегия покера: от позиций до ICM",
    description: "Стратегия покера для любителей: позиции, стартовые руки, шансы и ауты, 3-бет, контбет, блеф, ICM и пуш-фолд — с примерами раздач и нашими чартами.",
  },
};
export default hub;
```

`en/hub.ts` — та же структура: h1 «How to play to win, not just by the rules», seo.title «Poker strategy: from positions to ICM», остальное — перевод (EN-first тон, как в `en/texas-holdem.ts`).

- [ ] **Step 5:** заглушка статьи не нужна: `STRATEGY` пуст до Task 12, циклы по статьям в тесте ничего не проверяют, а «unknown slug» использует `STRATEGY[0]` — заменить его на `"positions"` (вернёт `null`, пока статьи нет; после Task 12 проверка `de` всё равно даёт `null`). Тест → PASS.
- [ ] **Step 6:** коммит `feat(learn): strategy registry, loader and hub texts`.

---

### Task 6: Контент-тест стратегии

**Files:**
- Create: `web/src/content/learn/strategy/strategy.test.ts`
- Modify: `web/src/content/learn/links.test.ts` (ссылки статей)

- [ ] **Step 1: Тест:**

```ts
// web/src/content/learn/strategy/strategy.test.ts — every live article: RU/EN parity (strings blanked), valid cards,
// tokens resolve, every claim holds, terms exist and belong to one article, related exist, SEO title length.
import { describe, expect, it } from "vitest";
import { glossaryTerm } from "../glossary";
import { cardCodesOf, parseCardCode, specCode } from "@/lib/learn/cards";
import { checkClaim } from "@/lib/learn/strategy/claims";
import { mapStrings, resolveTokens, tokensIn } from "@/lib/learn/strategy/tokens";
import { STRATEGY_SLUGS, loadStrategyRaw } from "./registry";
import type { StrategyPage } from "./types";

const KEEP = ["t", "c", "state", "id", "tone", "size", "marker", "pos", "tool", "hero", "kind", "hand", "action", "situation", "from", "to", "group"];
const CARD = /^[2-9TJQKAx][shdcx]$/;
const strip = (p: StrategyPage) =>
  JSON.stringify(p, (k, v) => (k === "subtitle" ? undefined : typeof v === "string" && !KEEP.includes(k) && !CARD.test(v) ? "" : v));
const TITLE_MAX = 50; // + " | PokerLoop" ≈ 60

const all = async () => Promise.all(STRATEGY_SLUGS.map(async (s) => [s, (await loadStrategyRaw("ru", s))!, (await loadStrategyRaw("en", s))!] as const));

describe.each(STRATEGY_SLUGS)("%s", (slug) => {
  it("RU and EN: same structure, claims, terms, tokens", async () => {
    const [ru, en] = [(await loadStrategyRaw("ru", slug))!, (await loadStrategyRaw("en", slug))!];
    expect(strip(en)).toBe(strip(ru));
    expect(en.claims).toEqual(ru.claims);
    expect(en.terms).toEqual(ru.terms);
    expect(tokensIn(JSON.stringify(en))).toEqual(tokensIn(JSON.stringify(ru)));
  });
  it("tokens resolve in both locales", async () => {
    for (const l of ["ru", "en"] as const) {
      const p = (await loadStrategyRaw(l, slug))!;
      expect(() => mapStrings(p, (s) => resolveTokens(s, l))).not.toThrow();
    }
  });
  it("every claim holds", async () => {
    const p = (await loadStrategyRaw("ru", slug))!;
    for (const c of p.claims) expect(checkClaim(c), JSON.stringify(c)).toMatchObject({ ok: true });
  });
  it("cards valid, no face-up card twice in a block, section ids unique", async () => {
    const p = (await loadStrategyRaw("ru", slug))!;
    expect(new Set(p.sections.map((s) => s.id)).size).toBe(p.sections.length);
    for (const s of p.sections)
      for (const b of s.blocks) {
        const codes = cardCodesOf(b);
        for (const c of codes) expect(() => parseCardCode(specCode(c))).not.toThrow();
        expect(new Set(codes).size, `${s.id}: duplicate card`).toBe(codes.length);
      }
  });
  it("shape: 3–5 takeaways, 3 related strategy articles, terms exist, title ≤ 50", async () => {
    for (const l of ["ru", "en"] as const) {
      const p = (await loadStrategyRaw(l, slug))!;
      expect(p.takeaways.length).toBeGreaterThanOrEqual(3);
      expect(p.takeaways.length).toBeLessThanOrEqual(5);
      expect(p.seo.title.length, p.seo.title).toBeLessThanOrEqual(TITLE_MAX);
      expect(p.seo.description.length).toBeLessThanOrEqual(155);
      for (const t of p.terms) expect(glossaryTerm(t), t).toBeTruthy();
      for (const r of p.related) expect(STRATEGY_SLUGS).toContain(r);
    }
  });
});

it("a glossary term belongs to at most one article", async () => {
  const seen = new Map<string, string>();
  for (const [slug, ru] of await all())
    for (const t of ru.terms) {
      expect(seen.get(t), `${t}: ${seen.get(t)} and ${slug}`).toBeUndefined();
      seen.set(t, slug);
    }
});
```

`related` в «shape» требует 3 живые статьи — до второй пачки проверять `expect(p.related.length).toBe(3)` не нужно, только существование слагов (как в коде выше).

- [ ] **Step 2: `links.test.ts`.** Прочитать файл целиком; в цикл по страницам добавить статьи стратегии (`STRATEGY_SLUGS` + `loadStrategyRaw`), а в резолвер ссылок — пути `/learn/strategy` и `/learn/strategy/<slug>` (+ якоря по `sections[].id`), `/learn/tools/<tool>` с query-строкой (отрезать `?…` перед проверкой).
- [ ] **Step 3:** `npx vitest run src/content/learn` → PASS (пока статей нет — `describe.each([])` ничего не гоняет; vitest может ругаться на пустой `describe.each` — тогда обернуть в `if (STRATEGY_SLUGS.length)`).
- [ ] **Step 4:** коммит `test(learn): strategy content checks`.

---

### Task 7: Компоненты блоков

**Files:**
- Create: `web/src/components/learn/strategy-card.tsx`
- Modify: `web/src/components/learn/blocks.tsx` (функции `Takeaways`, `ToolCard`, `OpenTable`; ветки `case "tool"`, `case "openTable"`)
- Modify: `web/messages/{ru,en}.json` (неймспейс `strategy`)

- [ ] **Step 1: Сообщения.** В `ru.json` новый верхний ключ `"strategy"`:

```json
"strategy": {
  "title": "Стратегия",
  "takeaways": "Главное",
  "tool": { "kind": "Инструмент", "open": "Открыть", "equity": "Калькулятор эквити", "icm": "ICM-калькулятор", "ranges": "Чарты префлопа" },
  "openTable": { "position": "Позиция", "share": "Опен-рейз, доля рук", "adds": "Что добавляется", "note": "Доли считаются из наших чартов префлопа: турнир, 8 мест, стек {stack} бб, все до вас сбросили." },
  "group": { "basics": "Основы", "streets": "Префлоп и постфлоп", "tournaments": "Турниры", "mind": "Голова" },
  "path": { "title": "Путь новичка", "step": "Шаг {n} из {total}", "next": "Дальше: {title}", "cta": "Читать дальше" },
  "all": "Все",
  "articles": "{n, plural, one {# статья} few {# статьи} other {# статей}}",
  "sources": "Источники и проверка",
  "hubBlock": { "title": "Стратегия", "all": "Все статьи" }
}
```

В `en.json` — те же ключи: «Strategy», «Key takeaways», «Tool / Open / Equity calculator / ICM calculator / Preflop charts», «Position / Open-raise, share of hands / What gets added», note «Shares come straight from our preflop charts: tournament, 8-handed, {stack}bb stacks, folded to you.», groups «Basics / Preflop & postflop / Tournaments / Mental game», path «Beginner path / Step {n} of {total} / Next: {title} / Read next», «All», `{n, plural, one {# article} other {# articles}}`, «Sources and fact-check», hubBlock «Strategy / All articles». Плюс `nav.learnStrategy` = «Стратегия» / «Strategy», `nav.learnStrategyHint` = «Как играть в плюс» / «How to play to win».

- [ ] **Step 2: `strategy-card.tsx`** (по компоненту Doop `StrategyCard`):

```tsx
// StrategyCard (Doop cxz6t9axp9): a strategy article on the hub and under «Читайте также».
import { useTranslations } from "next-intl";
import type { Level } from "@/content/learn/types";
import type { StrategyGroup } from "@/content/learn/strategy/types";
import { Link } from "@/i18n/navigation";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

const LEVEL: Record<Level, string> = {
  beginner: "bg-amber/16 text-amber",
  intermediate: "bg-surface-2 text-ink",
  advanced: "bg-brand/18 text-brand-text",
};

export function StrategyCard(p: { slug: string; group: StrategyGroup; title: string; card: string; level: Level; minutes: number; step?: number }) {
  const t = useTranslations();
  return (
    <Link
      href={`/learn/strategy/${p.slug}`}
      className={cn("flex h-full flex-col gap-2 rounded-lg border border-line bg-surface p-[18px] transition-colors hover:border-brand/55", FOCUS_RING)}
    >
      <span className="flex items-center justify-between gap-2">
        <span className="eyebrow">{t(`strategy.group.${p.group}`)}</span>
        <span className={cn("inline-flex h-[22px] items-center rounded-full px-2.5 text-[11.5px] font-semibold", LEVEL[p.level])}>
          {t(`learn.level.${p.level}`)}
        </span>
      </span>
      {p.step !== undefined && <i className="font-display text-[28px] leading-none text-brand-text not-italic">{p.step}</i>}
      <b className="font-display text-lg leading-[1.2]">{p.title}</b>
      <span className="text-[13.5px] leading-normal text-muted-foreground">{p.card}</span>
      <span className="mt-auto text-[12.5px] font-semibold text-muted-foreground">{t("learn.minutes", { n: p.minutes })}</span>
    </Link>
  );
}
```

Проверить по `web/src/app/globals.css`, что классы `bg-amber`, `text-amber`, `font-display`, `eyebrow`, `bg-surface-2` существуют (их используют `game-tile.tsx` / `page-toc.tsx`); если цвет «amber» называется иначе (акцент-2 `#FFB547`) — взять имя оттуда.

- [ ] **Step 3: В `blocks.tsx`** рядом с `QuizBanner` добавить:

```tsx
export function Takeaways({ items }: { items: string[] }) {
  const t = useTranslations("strategy");
  return (
    <div className="mt-6 rounded-lg border border-brand/35 bg-[color-mix(in_srgb,var(--accent-brand)_9%,var(--surface))] px-5 py-5 md:mt-7 md:px-[22px]">
      <span className="text-[11px] font-bold tracking-[0.16em] text-brand-text uppercase">{t("takeaways")}</span>
      <ol className="mt-3 grid gap-2.5">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-normal">
            <span className="grid size-6 flex-none place-items-center rounded-full bg-brand-solid text-xs font-bold text-brand-foreground">{i + 1}</span>
            <span><RichText text={it} /></span>
          </li>
        ))}
      </ol>
    </div>
  );
}

const TOOL_HREF = { equity: "/learn/tools/equity", icm: "/learn/tools/icm", ranges: "/learn/tools/ranges" } as const;

export function ToolCard({ tool, text, href, name, kind }: { tool: keyof typeof TOOL_HREF; text: string; href?: string; name?: string; kind?: string }) {
  const t = useTranslations("strategy.tool");
  return (
    <Link href={href ?? TOOL_HREF[tool]} className={cn("mt-5 flex items-center gap-4 rounded-lg border border-line bg-surface px-[18px] py-4 transition-colors hover:border-brand/55", FOCUS_RING)}>
      <span className="grid size-11 flex-none place-items-center rounded-xl bg-brand/16 text-brand-text" aria-hidden>
        <Calculator className="size-[22px]" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="eyebrow">{kind ?? t("kind")}</span>
        <b className="text-base">{name ?? t(tool)}</b>
        <span className="text-[13.5px] leading-[1.45] text-muted-foreground"><RichText text={text} /></span>
      </span>
      <span className="flex-none text-sm font-semibold text-brand-text">{t("open")} →</span>
    </Link>
  );
}

function OpenTable({ stack, rows }: { stack: number; rows: { hero: string; note: string; pct?: number }[] }) {
  const t = useTranslations("strategy.openTable");
  const label = (h: string) => (h === "UTG1" ? "UTG+1" : h);
  return (
    <figure className="mt-5">
      <div className={cn(PANEL, "overflow-hidden")}>
        <div className="hidden grid-cols-[90px_200px_1fr] bg-surface px-3.5 py-2.5 text-[11px] font-semibold tracking-[0.12em] text-muted-foreground uppercase md:grid">
          <span>{t("position")}</span><span>{t("share")}</span><span>{t("adds")}</span>
        </div>
        {rows.map((r) => (
          <div key={r.hero} className="grid grid-cols-[70px_1fr] gap-x-3 gap-y-1 border-t border-line px-3.5 py-3 text-sm md:grid-cols-[90px_200px_1fr]">
            <b>{label(r.hero)}</b>
            <span className="flex items-center gap-2.5">
              <i className="block h-2 rounded-full bg-brand-solid" style={{ width: `${(r.pct ?? 0) * 2}px` }} />
              <span className="font-semibold tabular-nums">≈ {r.pct}%</span>
            </span>
            <span className="col-span-2 leading-[1.45] text-ink/82 md:col-span-1"><RichText text={r.note} /></span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 text-13 text-muted-foreground">{t("note", { stack })}</figcaption>
    </figure>
  );
}
```

Импорт `Calculator` из `lucide-react`. В `switch` блоков:

```tsx
    case "tool":
      return <ToolCard tool={b.tool} text={b.text} href={b.href} />;
    case "openTable":
      return <OpenTable stack={b.stack} rows={b.rows} />;
```

Проверить имена переменных цвета (`--accent-brand`, `bg-brand-solid`, `text-brand-foreground`) — они уже используются в `BANNER`/`BANNER_CTA` в этом же файле.

- [ ] **Step 4:** `npx tsc --noEmit` и `npm run lint` → чисто. **Step 5:** коммит `feat(learn): StrategyCard, Takeaways, ToolCard, OpenTable`.

---

### Task 8: Слоты `LearnPageView` и «Путь новичка»

**Files:**
- Modify: `web/src/components/learn/learn-page-view.tsx`
- Create: `web/src/components/learn/strategy-path.tsx`

- [ ] **Step 1: Слоты.** Новые необязательные пропсы (старые вызовы не меняются):

```ts
  /** Средняя крошка и эйброу вместо «Правила игр» (стратегия: { label: "Стратегия", href: "/learn/strategy" }). */
  section?: { label: string; href: string };
  afterLead?: React.ReactNode;   // «Главное»
  asideExtra?: React.ReactNode;  // карточка «Путь новичка» под оглавлением
  afterFaq?: React.ReactNode;    // «Дальше: …» и «Источники»
  relatedNode?: React.ReactNode; // свой «Читайте также» вместо GameTile
```

В крошке: если `section` — ссылка `<Link href={section.href}>{section.label}</Link>` + разделитель вместо `t("eyebrow")`. В эйброу: `section?.label ?? (kind === "rules" ? t("eyebrow") : t("title"))`. `{afterLead}` — сразу после `<p>` лида (до `PageTocDropdown`). В `<aside>`: `<PageTocAside …/>{asideExtra}` — если `PageTocAside` сам `sticky`, обернуть оба в общий `div` со `sticky top-20` и убрать… — сначала прочитать `page-toc.tsx` целиком и повторить его способ залипания. `{afterFaq}` — после секции FAQ. Секция related: `relatedNode ?? (related.length > 0 && …старый код…)`.

- [ ] **Step 2: `strategy-path.tsx`:**

```tsx
// «Путь новичка» (STRATEGY_PATH): the aside card with step dots and the «Дальше» block after the FAQ (frame v1YALQXqSr).
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BANNER_CTA } from "./blocks";

export function PathAside({ step, total, nextTitle }: { step: number; total: number; nextTitle?: string }) {
  const t = useTranslations("strategy.path");
  return (
    <div className="mt-3 rounded-[14px] border border-line bg-surface p-4">
      <span className="eyebrow">{t("title")}</span>
      <b className="mt-1.5 block text-sm">{t("step", { n: step, total })}</b>
      <div className="mt-2 flex gap-1.5">
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i < step ? "h-1.5 w-7 rounded-full bg-brand-solid" : "h-1.5 w-7 rounded-full bg-line"} />
        ))}
      </div>
      {nextTitle && <span className="mt-2.5 block text-[12.5px] text-muted-foreground">{t("next", { title: nextTitle })}</span>}
    </div>
  );
}

export function PathNext({ step, total, next }: { step: number; total: number; next: { slug: string; title: string; card: string } }) {
  const t = useTranslations("strategy.path");
  return (
    <div className="mt-10 flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 md:mt-14 md:flex-row md:items-center md:px-[22px]">
      <div className="flex-1">
        <span className="eyebrow">{t("title")} · {t("step", { n: step, total })}</span>
        <b className="mt-1.5 block font-display text-xl">{t("next", { title: next.title })}</b>
        <p className="mt-1 text-sm text-ink/82">{next.card}</p>
      </div>
      <Link href={`/learn/strategy/${next.slug}`} className={BANNER_CTA}>{t("cta")}</Link>
    </div>
  );
}
```

- [ ] **Step 3:** `npx tsc --noEmit`; открыть любую страницу правил локально (`npm run dev`, `/ru/learn/texas-holdem`) — не изменилась. **Step 4:** коммит `feat(learn): LearnPageView slots and beginner path`.

---

### Task 9: Маршрут статьи

**Files:**
- Create: `web/src/app/[locale]/learn/strategy/[slug]/page.tsx`
- Modify: `web/src/lib/learn/json-ld.ts` (`learnArticle` — необязательный `image`)

- [ ] **Step 1: `learnArticle(page, locale, path, level, image?)`** — `image: image ?? \`${SITE_URL}/og/${locale}.png\``.
- [ ] **Step 2: Страница:**

```tsx
// /learn/strategy/<slug> — a strategy article (frame v1YALQXqSr), prerendered for every live slug.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Takeaways } from "@/components/learn/blocks";
import { LearnPageView } from "@/components/learn/learn-page-view";
import { RichText } from "@/components/learn/rich-text";
import { StrategyCard } from "@/components/learn/strategy-card";
import { PathAside, PathNext } from "@/components/learn/strategy-path";
import { JsonLd } from "@/components/seo/json-ld";
import { STRATEGY_PATH, STRATEGY_SLUGS, loadStrategy, loadStrategyCards } from "@/content/learn/strategy/registry";
import { learnArticle, learnBreadcrumb } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import { SITE_URL, type Locale } from "@/lib/seo";

type Props = { params: Promise<{ locale: string; slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => STRATEGY_SLUGS.map((slug) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const page = await loadStrategy(locale, slug);
  if (!page) return {};
  return pageMetadata({ locale: locale as Locale, path: `/learn/strategy/${slug}`, title: page.seo.title, description: page.seo.description, type: "article", modifiedTime: page.updated });
}

export default async function StrategyArticle({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const page = await loadStrategy(locale, slug);
  if (!page) notFound();
  const [t, tl, tNav, cards] = await Promise.all([
    getTranslations({ locale, namespace: "strategy" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
    loadStrategyCards(locale),
  ]);
  const card = (s: string) => cards.find((c) => c.slug === s);
  const related = page.related.flatMap((s) => card(s) ?? []);
  const i = STRATEGY_PATH.indexOf(slug);
  const next = i >= 0 ? card(STRATEGY_PATH[i + 1] ?? "") : undefined;
  const path = `/learn/strategy/${slug}`;
  const loc = locale as Locale;
  return (
    <>
      <JsonLd
        data={[
          learnArticle({ ...page, related: [] }, loc, path, tl(`level.${page.level}`), `${SITE_URL}/${locale}${path}/opengraph-image`),
          learnBreadcrumb(loc, tNav("home"), [[tl("title"), "/learn"], [t("title"), "/learn/strategy"], [page.title, path]]),
        ]}
      />
      <LearnPageView
        page={{ ...page, related: [] }}
        section={{ label: t("title"), href: "/learn/strategy" }}
        afterLead={<Takeaways items={page.takeaways} />}
        asideExtra={i >= 0 ? <PathAside step={i + 1} total={STRATEGY_PATH.length} nextTitle={next?.title} /> : null}
        afterFaq={
          <>
            {i >= 0 && next && <PathNext step={i + 1} total={STRATEGY_PATH.length} next={next} />}
            {page.sources.length > 0 && (
              <section className="mt-9 md:mt-14">
                <h2 className="text-[21px] leading-[1.2] md:text-[28px]">{t("sources")}</h2>
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-ink/82">
                  {page.sources.map((s, k) => <li key={k}><RichText text={s} /></li>)}
                </ul>
              </section>
            )}
          </>
        }
        relatedNode={
          related.length > 0 && (
            <section>
              <h2 className="mt-9 text-[21px] leading-[1.2] md:mt-14 md:text-[28px]">{tl("related")}</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
                {related.map((r) => <StrategyCard key={r.slug} {...r} />)}
              </div>
            </section>
          )
        }
      />
    </>
  );
}
```

Проверить: `SITE_URL` экспортируется из `@/lib/seo` (его импортирует `json-ld.ts`); формат URL локали у `absoluteUrl` — взять тот же, что даёт `absoluteUrl(path, locale)` + `/opengraph-image`, если у RU нет префикса `/ru`.

- [ ] **Step 3:** `npx tsc --noEmit`. **Step 4:** коммит `feat(learn): strategy article route`.

---

### Task 10: Хаб `/learn/strategy`

**Files:**
- Create: `web/src/app/[locale]/learn/strategy/page.tsx`, `web/src/app/[locale]/learn/strategy/level-filter.tsx`

- [ ] **Step 1: Фильтр** (клиентский; без JS видно всё):

```tsx
"use client";
// Level filter of the strategy hub: ?level=beginner|intermediate|advanced hides other cards via data-level.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const LEVELS = ["beginner", "intermediate", "advanced"] as const;

export function LevelFilter({ counts }: { counts: Record<(typeof LEVELS)[number] | "all", number> }) {
  const t = useTranslations();
  const level = useSearchParams().get("level");
  const router = useRouter();
  const pathname = usePathname();
  const pick = (l: string | null) => router.replace(l ? `${pathname}?level=${l}` : pathname, { scroll: false });
  const item = (key: string | null, label: string, n: number) => (
    <button key={key ?? "all"} type="button" onClick={() => pick(key)} aria-pressed={level === key}
      className={cn("inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold", level === key ? "bg-ink text-ground" : "text-muted-foreground hover:text-ink")}>
      {label}<span className="rounded-full bg-surface-2 px-1.5 text-[11px]">{n}</span>
    </button>
  );
  return (
    <>
      <div className="mt-6 flex gap-2 overflow-x-auto">
        {item(null, t("strategy.all"), counts.all)}
        {LEVELS.map((l) => item(l, t(`learn.level.${l}`), counts[l]))}
      </div>
      {level && <style>{`[data-level]:not([data-level="${level}"]){display:none}`}</style>}
    </>
  );
}
```

`StrategyCard` получает обёртку `<div data-level={level}>` на хабе (не внутри компонента). Проверить, как в проекте сделан `SegItem` (поиск `aria-pressed` / сегменты событий) и взять те же классы, если они есть.

- [ ] **Step 2: Страница хаба** — по кадру `HrKSSEzZ5T`: крошка; эйброу `t("strategy.title")`; h1, лид; `LevelFilter` в `<Suspense>` (из‑за `useSearchParams`); справа — плитка «N статей» (`t("strategy.articles", { n })`) + `hub.stats`; «С чего начать» — `STRATEGY_PATH` с `step`; группы `streets`, `tournaments`, `mind` — заголовок, счётчик, лид, сетка карточек (группа без живых статей не выводится); «Проверьте на практике» — `hub.tools.items` → `ToolCard` c `name`/`kind`; `QuizBanner` из `blocks.tsx`. Метаданные — `pageMetadata({ path: "/learn/strategy", title: hub.seo.title, description: hub.seo.description })`; JSON-LD — `learnBreadcrumb` и `learnItemList(loc, hub.h1, cards.map(c => ({ name: c.title, path: \`/learn/strategy/${c.slug}\` })))`.
- [ ] **Step 3:** `npm run dev` → `/ru/learn/strategy`, `/en/learn/strategy`: сверить со скриншотом кадра (Doop `get_frame_screenshot HrKSSEzZ5T`), фильтр уровня, мобильная ширина 390 — с мобильным кадром из Task 0.
- [ ] **Step 4:** коммит `feat(learn): strategy hub`.

---

### Task 11: Меню, хаб «Обучения», sitemap, глоссарий

**Files:** `web/src/components/learn-nav.ts`, `web/src/app/[locale]/learn/page.tsx`, `web/src/lib/sitemap.ts`, `web/src/lib/sitemap.test.ts`, `web/src/app/[locale]/learn/glossary/[term]/page.tsx`

- [ ] **Step 1: Меню.** `LearnNavKey` += `"learnStrategy"`; в `LEARN_NAV` вторым пунктом `{ key: "learnStrategy", href: "/learn/strategy", icon: Lightbulb }` (`lucide-react`). Проверить `header-nav.tsx` и `mobile-menu-learn.tsx`: они рендерят `LEARN_NAV` по `nav.<key>` / `nav.<key>Hint` — ключи уже добавлены в Task 7.
- [ ] **Step 2: Sitemap — тест (падает)** в `sitemap.test.ts`:

```ts
  it("strategy hub and articles", () => {
    const urls = learnEntries([], [], {}, undefined, undefined, [{ slug: "positions", updated: "2026-12-18" }]).map((e) => e.url);
    expect(urls.some((u) => u.endsWith("/learn/strategy"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/learn/strategy/positions"))).toBe(true);
  });
```

Реализация: шестой параметр `strategy: readonly { slug: string; updated?: string }[] = []`; в массив — `localizedEntries("/learn/strategy", …priority 0.7)` и по статье `localizedEntries(\`/learn/strategy/${s.slug}\`, undefined, { ...lastmod(s.updated), changeFrequency: "monthly", priority: 0.6 })`; `learnSitemap()` передаёт `await Promise.all(STRATEGY_SLUGS.map(async s => ({ slug: s, updated: (await loadStrategyRaw("ru", s))?.updated })))`. `npx vitest run src/lib/sitemap.test.ts` → PASS.
- [ ] **Step 3: Глоссарий.** В `glossary/[term]/page.tsx` после вычисления `reads`:

```ts
  const strategy = (await loadStrategyCards(locale)).find((c) => c.terms.includes(slug));
  const readsAll: TermRead[] = strategy
    ? [{ href: `/learn/strategy/${strategy.slug}`, title: `${t("moreInStrategy")}: ${strategy.title}`, text: strategy.card }, ...reads]
    : reads;
```

и передать `reads={readsAll}`. Ключ `learn.glossary.moreInStrategy` = «Подробнее в стратегии» / «More in strategy».
- [ ] **Step 4: Блок на `/learn`.** В `app/[locale]/learn/page.tsx` после блока калькуляторов: заголовок `t("strategy.hubBlock.title")`, ссылка «Все статьи» на `/learn/strategy` (класс `MORE`), сетка из первых 4 `STRATEGY_PATH` (`StrategyCard` со `step`). Если живых статей пути меньше 4 — показать сколько есть; 0 — блок не выводить.
- [ ] **Step 5:** `npm test`, `npx tsc --noEmit`, `npm run lint`. **Step 6:** коммит `feat(learn): strategy in nav, learn hub, sitemap, glossary`.

---

### Task 12: Статья `positions` (RU+EN)

**Files:** `web/src/content/learn/strategy/ru/positions.ts`, `web/src/content/learn/strategy/en/positions.ts`; `registry.ts` (`STRATEGY` += positions); глоссарий — термин Lojack.

- [ ] **Step 1: Lojack в глоссарий.** Открыть https://www.pokernews.com/pokerterms/ (Chrome) — есть ли Lojack; если нет — проверить по GTO Wizard / Upswing / Wikipedia (правило памяти «Check inventions vs PokerNews»). Добавить запись в `glossary-l-z.ts` по образцу `hijack` (категория «Стол и позиции», `see: ["hijack", "utg", "middle-position"]` — слаги сверить). `npx vitest run src/content/learn` → PASS.
- [ ] **Step 2: RU-статья** — текст из кадра `v1YALQXqSr` (уже сверен с `charts.json`), в модели:
  - `slug: "positions"`, `group: "basics"`, `level: "beginner"`, `minutes: 8`, `updated: "<дата коммита>"`;
  - `title: "Позиции в покере"`, `h1: "Позиции в покере: почему баттон — лучшее место"`, `subtitle: "Poker Positions"` (главный запрос в начале h1 и title — спека, SEO п.1);
  - `seo.title: "Позиции в покере: названия и как играть"` (≤ 50), `seo.description` ≤ 155 с «позиции в покере», «6-max», «баттон»;
  - `takeaways`: три пункта кадра; доли — токенами: «С баттона открывают {{open:100:BTN}} рук, с первой позиции — {{open:100:UTG}}»;
  - разделы (`id`): `what`, `seats` (стол 6 мест + **названия для 6-max, 8-max и 9-max** — таблица `table`, запрос из подсказок), `how-many` (`openTable` stack 100: UTG, UTG1, LJ, HJ, CO, BTN с заметками из кадра + блок `tool` ranges, `href: "/learn/tools/ranges?stack=100&sit=open&hero=UTG"` — формат query сверить с `lib/learn/ranges/url.ts`), `why-last`, `example` (`pokerTable` из кадра, рейз «до {{raise:100:BTN}}»), `blinds`, `mistakes` (3 × `callout` warn);
  - `claims`: `{ kind: "chart", spot: { stack: 100, situation: "open", hero: "UTG" }, hand: "K9o", action: "fold" }`, то же `CO` → `fold`, `BTN` → `raise`; плюс по одному `chart` на каждую руку, упомянутую в колонке «что добавляется» (например `HJ` `22` raise, `UTG` `22` fold);
  - `terms: ["position", "utg", "hijack", "cutoff", "lojack"]` (только существующие слаги; `button` — если есть);
  - первое упоминание каждого термина — ссылка `[хайджек](/learn/glossary/hijack)`; правила ставок — ссылкой на `/learn/texas-holdem#…` (якорь сверить по `sections[].id`);
  - `faq`: 4 вопроса кадра, формулировки как в подсказках («Как называются позиции в покере?», «Какая позиция самая выгодная?»…);
  - `sources`: «Доли опенов — [наши чарты префлопа](/learn/tools/ranges) (упрощённая версия чартов GTO Wizard, используется с разрешения)», «Названия позиций — по глоссарию PokerLoop и PokerNews»;
  - `related: ["starting-hands", "3-bet", "hand-ranges"]` — пока они не живые, тест про существование `related` упадёт: до второй пачки оставить `related: []`.
- [ ] **Step 3: EN-статья** — та же структура (тест паритета), естественный английский, h1 «Poker positions: why the button is the best seat», seo.title «Poker positions: names and how to play them» (≤ 50).
- [ ] **Step 4:** `STRATEGY = [{ slug: "positions", group: "basics" }]`. `npm test` → PASS (теперь циклы в `registry.test.ts` и `strategy.test.ts` проверяют статью).
- [ ] **Step 5: Ревью согласованности** — субагент (`general-purpose`), без моего черновика в промпте, с заданием:

> Прочитай `web/src/content/learn/strategy/ru/positions.ts` и `en/positions.ts`. Сверь каждое утверждение с: записями глоссария по ссылкам статьи (`web/src/content/learn/glossary-*.ts`), страницей правил `web/src/content/learn/ru/texas-holdem.ts` (раздел «Позиции» и «Стартовые руки»), чартами `web/src/content/learn/ranges/charts.json` (open, 100bb). Верни список противоречий и непокрытых утверждений: число или «рейз/фолд» про руку без токена `{{…}}` или `claim`. Ничего не правь.

  Исправить найденное, `npm test`.
- [ ] **Step 6:** `npm run dev` → `/ru/learn/strategy/positions`, `/en/…`: сверить с кадром `v1YALQXqSr` и мобильным; проверить `<title>`, canonical/hreflang, JSON-LD (view-source).
- [ ] **Step 7:** коммит `feat(learn): strategy — positions`. Показать владельцу ссылку на превью (dev) для вычитки.

---

### Task 13: OG-картинка статьи

**Files:** `web/src/app/[locale]/learn/strategy/[slug]/opengraph-image.tsx`, `web/src/assets/fonts/Onest-Bold.ttf`

- [ ] **Step 1:** шрифт — `Onest-Bold.ttf` из github.com/google/fonts (`ofl/onest/`, лицензия OFL) в `web/src/assets/fonts/`; в начале файла комментарий с источником.
- [ ] **Step 2:**

```tsx
// OG card of a strategy article: dark ground, eyebrow, title, PokerLoop. Static per slug × locale.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { STRATEGY_SLUGS, loadStrategy } from "@/content/learn/strategy/registry";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const generateStaticParams = () => STRATEGY_SLUGS.map((slug) => ({ slug }));

export default async function Image({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const page = await loadStrategy(locale, slug);
  const font = await readFile(path.join(process.cwd(), "src/assets/fonts/Onest-Bold.ttf"));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#0A0910", color: "#F4F1FA", fontFamily: "Onest" }}>
        <div style={{ fontSize: 28, letterSpacing: 4, color: "#FF3D8B", textTransform: "uppercase" }}>{locale === "ru" ? "Стратегия покера" : "Poker strategy"}</div>
        <div style={{ fontSize: 72, lineHeight: 1.05 }}>{page?.h1 ?? page?.title ?? ""}</div>
        <div style={{ fontSize: 30, color: "#8F89A3" }}>PokerLoop</div>
      </div>
    ),
    { ...size, fonts: [{ name: "Onest", data: font, weight: 700 }] },
  );
}
```

- [ ] **Step 3: метаданные.** В Next 16 файловая картинка НЕ перебивает `openGraph.images` страницы (`next/dist/lib/metadata/resolve-metadata.js`), а `pageMetadata` всегда ставит `/og/<locale>.png`. Поэтому: в `web/src/lib/page-metadata.ts` опция `image: "file"` — не задавать `openGraph.images` и `twitter.images`, оставить `twitter.card: "summary_large_image"`; тест на это в `page-metadata`-тестах (если их нет — рядом новый). Маршрут статьи передаёт `image: "file"`. URL для JSON-LD — общий хелпер `strategyOgImage(slug, locale)` = `${absoluteUrl(\`/learn/strategy/${slug}\`, locale)}/opengraph-image` (хеш-суффикса нет: нет route groups/parallel), им пользуется и маршрут вместо строки в Task 9.
- [ ] **Step 4:** `next dev` (сборка в песочнице может упасть на `next/font/google` — тогда dev): `/ru/learn/strategy/positions/opengraph-image` — PNG с кириллицей; в `<head>` статьи `og:image` и `twitter:image` = `…/opengraph-image?<hash>`; JSON-LD `image` — тот же путь без query. Task 13 выкатывать вместе с Task 12 (иначе JSON-LD указывает на 404).
- [ ] **Step 5:** коммит `feat(learn): strategy OG image`.

---

### Task 14: Пачки статей 2–6

Одна пачка = один коммит (или PR-ревью) и одна вычитка владельцем. Порядок:
1. `starting-hands`, `odds-and-outs`, `bankroll`, `player-types`
2. `3-bet`, `hand-ranges`, `c-bet`, `bet-sizing`
3. `value-betting`, `bluffing`, `check-raise`, `folding`
4. `mtt-stages`, `icm-bubble`, `push-fold`
5. `tilt`, `tells`

Для **каждой статьи** (чек-лист; без пункта статья не мержится):

- [ ] Главный запрос RU/EN — из таблицы спеки (раздел SEO): в начале h1, `seo.title` (≤ 50), первом абзаце.
- [ ] Разделы, которые ищут (спека, SEO п.3): `starting-hands` — таблица рук + `tool` ranges; `odds-and-outs` — таблица «ауты → % на тёрн / на ривер» (каждая строка — `claim` `outs`) + `tool` equity; `bankroll` — таблица бай-инов; `push-fold` — честно «наши чарты — от 15bb», `tool` ranges с `stack=15`; `hand-ranges` — `tool` ranges; `icm-bubble` — `claim` `icm` на пример + `tool` icm.
- [ ] Цифры из чартов — только токены/`openTable`; руки «рейз/фолд/колл» — `claim` `chart`; ауты, комбинации, эквити, ICM — `claim` соответствующего вида.
- [ ] Перед тем как вписать вывод о руке — открыть спот в `charts.json` (или `/learn/tools/ranges`): писать то, что показывает чарт, а не «как принято».
- [ ] Термины: первое упоминание — ссылка на глоссарий; нет термина — добавить в глоссарий после проверки по PokerNews (например «блеф-кетчер»); `terms` — термины, которые статья объясняет (тест: один термин — одна статья; глоссарный `title` «что это», у статьи — «как играть»).
- [ ] Правила игры — ссылкой на `/learn/texas-holdem#…`, не пересказом.
- [ ] `takeaways` 3–5, `faq` 3–5 вопросов в формулировках поиска, `sources`, `related` — 3 живые статьи; обновить `related` у ранее написанных статей, если появились лучшие соседи.
- [ ] EN — та же структура, естественный английский (не дословный перевод), формулировки EN-запроса.
- [ ] `STRATEGY` += слаг (с группой); `npm test`, `npx tsc --noEmit`, `npm run lint`.
- [ ] Ревью согласованности — тот же субагент, что в Task 12 Step 5, со списком файлов пачки и спотами чартов, на которые она опирается.
- [ ] Ссылка в правилах холдема: раздел «Позиции» → `/learn/strategy/positions`, «Стартовые руки» → `starting-hands`, «Когда сбрасывать: шансы банка» → `odds-and-outs` (RU и EN; `links.test.ts`).
- [ ] Коммит `feat(learn): strategy — <slugs>`; владелец вычитывает.

---

### Task 15: Финал

- [ ] `npm test`, `npx tsc --noEmit`, `npm run lint`, `npm run build` — чисто.
- [ ] `/learn/strategy` — все 18 статей, счётчики фильтра 8/8/2, у каждой группы своя сетка; меню, блок на `/learn`, «Подробнее в стратегии» в глоссарии (например `/ru/learn/glossary/3-bet`).
- [ ] Sitemap `/sitemap/learn.xml` (путь сверить с `sitemapUrl("learn")`) — 19 × 2 URL стратегии.
- [ ] Rich Results Test (search.google.com/test/rich-results) на одной статье после деплоя — Article и BreadcrumbList без ошибок.
- [ ] PR в `main` (тело — навык `mattpocock-skills:pr`), владелец мержит.
