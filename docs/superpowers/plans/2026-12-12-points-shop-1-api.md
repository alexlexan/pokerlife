# Points shop 1 — API: catalog, buying, monthly stock, fulfilment — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users can spend points: buy tournament tickets/backing (limited monthly stock, account older than 30 days) and profile cosmetics (frames, nick colours, «Океан» badges), equip cosmetics, and the operator fulfils or cancels prize orders from `nr-admin`.

**Architecture:** Part 1 of 6 — roadmap `docs/superpowers/plans/2026-12-12-points-shop-roadmap.md`. The catalog is code (`api/src/lib/shop/catalog.ts`), not a table: prices change with a deploy, and the design fixes the 34 cosmetics. Pure rules (MSK month, eligibility, ladder order) live in small tested modules; one function `buyItem()` does a purchase in a single transaction under an advisory lock (no overselling), spending through the existing ledger (`applyPoints`, reason `SPEND`). New tables: `ShopOrder` (prizes), `UserCosmetic` (owned cosmetics); equip slots are three columns on `User`. Public `GET /shop`, personal `/me/shop*`, operator `/agent/shop/*` + CLI.

**Tech Stack:** Express 5 + Prisma 7 (Postgres), zod contracts → `web/src/types/contracts.d.ts`, vitest + `api/test/fakePrisma.ts`; newsroom CLI in `parser/src/newsroom/cli.ts`.

**Decisions (keep them):**
- Prices: tickets $5/$10/$25/$50 = 1 500 / 3 000 / 7 500 / 15 000, monthly stock 40 / 15 / 4 / 1. Merch t-shirt 18 000, cap 18 000, hoodie 60 000 — `soon: true` (listed, not buyable).
- Month = calendar month in **Moscow time** (UTC+3, no DST): key `"YYYY-MM"`. Monthly stock uses it.
- Prize eligibility (owner, 2026-12-12: «пока всё разрешить, ужесточать потом»): only `createdAt` ≥ 30 days ago. `prizeBlocks()` still returns a list of blocks so stricter rules (Telegram, check-ins, one prize a month) can be added later without changing callers.
- Cosmetics: anyone signed in and not banned; each item bought once; «Океан» badge N needs badge N−1 owned.
- A purchase is idempotent by `requestId` (UUID from the client): ledger key `shop:<requestId>`.
- Cancel = refund: ledger `REFUND`, key `shop-refund:<orderId>`, order `CANCELLED` (frees the stock).
- Sign-up bonus becomes **15**.

---

## Working directory and conventions

- Work in a worktree (keep `main` checked out in the main copy): `git -C /Users/aleks/Documents/PokerLife worktree add ../PokerLife-shop1 -b feat/points-shop-1 main` → `$WT=/Users/aleks/Documents/PokerLife-shop1`. Copy `api/.env` from the main copy (never commit it). Symlink `api/node_modules` and `parser/node_modules` to the main copy.
- Stage files by name; commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push to `main`.
- API tests: `cd $WT/api && npx vitest run <file>`; types `npx tsc --noEmit`. Parser: `cd $WT/parser && npx vitest run src/newsroom/cli.test.ts`.
- After any change in `api/src/contracts/*`: `cd $WT/api && npm run contracts` and commit `web/src/types/contracts.d.ts`.
- Not in prod yet for this feature: one migration, made with `npx prisma migrate dev --name points_shop` against the local dev DB (`docker compose -f docker-compose.dev.yml up -d`).

## File structure

- Modify `api/src/lib/points/ledger.ts` — `SIGNUP_BONUS = 15`.
- Create `api/src/lib/shop/catalog.ts` (+ test) — all items, lookups.
- Create `api/src/lib/shop/month.ts` (+ test) — MSK month key and start.
- Create `api/src/lib/shop/eligibility.ts` (+ test) — `prizeBlocks()` (30-day rule), `ladderBlock()`.
- Modify `api/prisma/schema.prisma` — `ShopOrder`, `ShopOrderStatus`, `UserCosmetic`, `User.frameId/nickStyleId/badgeId`; migration `points_shop`.
- Create `api/src/lib/shop/buy.ts` (+ test) — `buyItem()`.
- Create `api/src/contracts/shop.ts`; modify `api/src/contracts/index.ts`.
- Create `api/src/routes/shop.ts` (+ test) — `GET /shop`; modify `api/src/index.ts` (mount).
- Create `api/src/routes/me-shop.ts` (+ test) — `GET /me/shop`, `POST /me/shop/buy`, `POST /me/shop/equip`; modify `api/src/routes/me.ts` (mount).
- Create `api/src/lib/shop/alert.ts` (+ test) — Telegram alert to admins on a new order.
- Create `api/src/routes/agent/shop.ts` (+ test) — orders list / done / cancel; modify `api/src/routes/agent/index.ts`.
- Modify `parser/src/newsroom/cli.ts`, `parser/src/newsroom/guard.ts`, `parser/src/newsroom/cli.test.ts` — `shop orders|done|cancel`.

---

### Task 1: Sign-up bonus 15

**Files:**
- Modify: `api/src/lib/points/ledger.ts`
- Test: `api/src/lib/points/ledger.test.ts`

- [ ] **Step 1: Write the failing test** — append to `ledger.test.ts`:

```ts
import { SIGNUP_BONUS } from "./ledger";

describe("SIGNUP_BONUS", () => {
  it("is 15 (owner, 2026-12-12: small, so fresh accounts can't farm prizes)", () => {
    expect(SIGNUP_BONUS).toBe(15);
  });
});
```

(If `describe`/`it`/`expect` are already imported at the top of the file, don't import them again.)

- [ ] **Step 2: Run it** — `cd $WT/api && npx vitest run src/lib/points/ledger.test.ts` → FAIL `expected 100 to be 15`.

- [ ] **Step 3: Implement** — in `ledger.ts` change `export const SIGNUP_BONUS = 100;` to `export const SIGNUP_BONUS = 15;` and the doc comment `/** +100 once per user …` to `/** +15 once per user …`. Then `grep -rn "100" src/routes/me.test.ts src/lib/points/*.test.ts | grep -i signup` and update any test that hard-codes the old bonus to use `SIGNUP_BONUS`.

- [ ] **Step 4: Run** — `npx vitest run src/lib/points src/routes/me.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/points/ledger.ts api/src/lib/points/ledger.test.ts
git commit -m "api: бонус за регистрацию 15 очков вместо 100"
```

---

### Task 2: Catalog

**Files:**
- Create: `api/src/lib/shop/catalog.ts`
- Test: `api/src/lib/shop/catalog.test.ts`

- [ ] **Step 1: Write the failing test** — `catalog.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { CATALOG, itemById, isPrize, OCEAN } from "./catalog";

describe("catalog", () => {
  it("has unique ids", () => {
    expect(new Set(CATALOG.map((i) => i.id)).size).toBe(CATALOG.length);
  });
  it("prices tickets at the approved rate and the whole $500 as monthly stock", () => {
    const t = CATALOG.filter((i) => i.category === "TOURNEY");
    expect(t.map((i) => [i.usd, i.price, i.monthlyStock])).toEqual([[5, 1500, 40], [10, 3000, 15], [25, 7500, 4], [50, 15000, 1]]);
    expect(t.reduce((s, i) => s + i.usd! * i.monthlyStock!, 0)).toBe(500);
  });
  it("lists merch as soon", () => {
    expect(CATALOG.filter((i) => i.category === "MERCH").map((i) => [i.id, i.price, i.soon])).toEqual([
      ["merch-tshirt", 18000, true], ["merch-cap", 18000, true], ["merch-hoodie", 60000, true],
    ]);
  });
  it("has 34 profile items: 16 frames, 8 nick styles, 10 ocean badges", () => {
    const p = CATALOG.filter((i) => i.category === "PROFILE");
    expect(p).toHaveLength(34);
    expect(p.filter((i) => i.slot === "FRAME")).toHaveLength(16);
    expect(p.filter((i) => i.slot === "NICK")).toHaveLength(8);
    expect(p.filter((i) => i.slot === "BADGE")).toHaveLength(10);
  });
  it("orders the ocean ladder by rank with rising prices", () => {
    expect(OCEAN.map((i) => i.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(OCEAN.map((i) => i.price)).toEqual([300, 600, 1000, 1500, 2500, 4000, 6000, 10000, 15000, 25000]);
  });
  it("finds items and tells prizes from cosmetics", () => {
    expect(itemById("ticket-5")?.price).toBe(1500);
    expect(itemById("nope")).toBeUndefined();
    expect(isPrize(itemById("ticket-5")!)).toBe(true);
    expect(isPrize(itemById("merch-cap")!)).toBe(true);
    expect(isPrize(itemById("frame-neon")!)).toBe(false);
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/shop/catalog.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement** — `catalog.ts`:

```ts
// api/src/lib/shop/catalog.ts — everything the points shop sells. Code, not a table: prices change with a deploy.
// Design: Doop «§ 8 Очки» — shop arHZBVq5K_, cosmetics vSeHaMmtJP (numbers 1–34 there = order here).

export type ShopCategory = "TOURNEY" | "MERCH" | "PROFILE";
export type CosmeticSlot = "FRAME" | "NICK" | "BADGE";

export interface ShopItem {
  id: string;
  category: ShopCategory;
  title: string;
  titleEn: string;
  /** Points. */
  price: number;
  /** TOURNEY: dollar value of the ticket/backing. */
  usd?: number;
  /** Prizes: how many can be ordered per MSK month (all users together). */
  monthlyStock?: number;
  /** Shown but not buyable yet (merch before it is produced). */
  soon?: boolean;
  /** PROFILE: which equip slot it goes to. */
  slot?: CosmeticSlot;
  /** BADGE: position in the «Океан» ladder (1 = first). */
  rank?: number;
}

const ticket = (usd: number, price: number, monthlyStock: number): ShopItem => ({
  id: `ticket-${usd}`, category: "TOURNEY", title: `Билет или бэкинг $${usd}`, titleEn: `Ticket or backing $${usd}`, price, usd, monthlyStock,
});
const merch = (id: string, title: string, titleEn: string, price: number): ShopItem => ({
  id: `merch-${id}`, category: "MERCH", title, titleEn, price, monthlyStock: 0, soon: true,
});
const cos = (slot: CosmeticSlot, id: string, title: string, titleEn: string, price: number, rank?: number): ShopItem => ({
  id, category: "PROFILE", slot, title, titleEn, price, ...(rank ? { rank } : {}),
});

export const CATALOG: readonly ShopItem[] = [
  ticket(5, 1500, 40), ticket(10, 3000, 15), ticket(25, 7500, 4), ticket(50, 15000, 1),
  merch("tshirt", "Футболка PokerLife", "PokerLife T-shirt", 18000),
  merch("cap", "Кепка PokerLife", "PokerLife cap", 18000),
  merch("hoodie", "Худи PokerLife", "PokerLife hoodie", 60000),
  // frames 1–16
  cos("FRAME", "frame-felt", "Сукно", "Felt", 300),
  cos("FRAME", "frame-bronze", "Бронза · I", "Bronze · I", 500),
  cos("FRAME", "frame-silver", "Серебро · II", "Silver · II", 1000),
  cos("FRAME", "frame-gold", "Золото · III", "Gold · III", 2000),
  cos("FRAME", "frame-champion", "Чемпион · IV", "Champion · IV", 4000),
  cos("FRAME", "frame-neon", "Неон-контур", "Neon outline", 400),
  cos("FRAME", "frame-chip", "Кромка фишки", "Chip edge", 600),
  cos("FRAME", "frame-chip-color", "Кромка фишки · цвет", "Chip edge · colour", 800),
  cos("FRAME", "frame-hex", "Гекс", "Hex", 800),
  cos("FRAME", "frame-hex-gold", "Гекс · золото", "Hex · gold", 1500),
  cos("FRAME", "frame-hud", "HUD-прицел", "HUD sight", 800),
  cos("FRAME", "frame-scan", "Скан", "Scan", 1000),
  cos("FRAME", "frame-spade", "Масть · пики", "Suit · spades", 500),
  cos("FRAME", "frame-heart", "Масть · червы", "Suit · hearts", 500),
  cos("FRAME", "frame-club", "Масть · трефы", "Suit · clubs", 500),
  cos("FRAME", "frame-diamond", "Масть · бубны", "Suit · diamonds", 500),
  // nick styles 17–24
  cos("NICK", "nick-pink", "Розовый неон", "Pink neon", 400),
  cos("NICK", "nick-amber", "Янтарь", "Amber", 400),
  cos("NICK", "nick-mint", "Мята", "Mint", 400),
  cos("NICK", "nick-ice", "Лёд", "Ice", 400),
  cos("NICK", "nick-sunset", "Градиент «Закат»", "Sunset gradient", 1000),
  cos("NICK", "nick-felt", "Градиент «Сукно»", "Felt gradient", 1000),
  cos("NICK", "nick-gold", "Золотой блеск", "Gold shine", 1500),
  cos("NICK", "nick-caps", "Капс-шрифт", "Caps", 500),
  // «Океан» badges 25–34, bought in order
  cos("BADGE", "ocean-shrimp", "Креветка", "Shrimp", 300, 1),
  cos("BADGE", "ocean-fish", "Рыбка", "Fish", 600, 2),
  cos("BADGE", "ocean-crab", "Краб", "Crab", 1000, 3),
  cos("BADGE", "ocean-starfish", "Морская звезда", "Starfish", 1500, 4),
  cos("BADGE", "ocean-jellyfish", "Медуза", "Jellyfish", 2500, 5),
  cos("BADGE", "ocean-turtle", "Черепаха", "Turtle", 4000, 6),
  cos("BADGE", "ocean-octopus", "Осьминог", "Octopus", 6000, 7),
  cos("BADGE", "ocean-dolphin", "Дельфин", "Dolphin", 10000, 8),
  cos("BADGE", "ocean-whale", "Кит", "Whale", 15000, 9),
  cos("BADGE", "ocean-shark", "Акула", "Shark", 25000, 10),
];

const BY_ID = new Map(CATALOG.map((i) => [i.id, i]));
export const itemById = (id: string): ShopItem | undefined => BY_ID.get(id);
export const isPrize = (i: ShopItem): boolean => i.category === "TOURNEY" || i.category === "MERCH";
export const OCEAN: readonly ShopItem[] = CATALOG.filter((i) => i.slot === "BADGE").sort((a, b) => a.rank! - b.rank!);
```

- [ ] **Step 4: Run** — `npx vitest run src/lib/shop/catalog.test.ts` → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/shop/catalog.ts api/src/lib/shop/catalog.test.ts
git commit -m "api: каталог магазина очков — билеты, мерч, 34 косметики"
```

---

### Task 3: MSK month

**Files:**
- Create: `api/src/lib/shop/month.ts`
- Test: `api/src/lib/shop/month.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { prizeMonth, monthStart } from "./month";

describe("prizeMonth (Moscow time)", () => {
  it("is still November at 20:59 UTC on Nov 30", () => {
    expect(prizeMonth(new Date("2026-11-30T20:59:59Z"))).toBe("2026-11");
  });
  it("turns December at 21:00 UTC on Nov 30 (00:00 MSK)", () => {
    expect(prizeMonth(new Date("2026-11-30T21:00:00Z"))).toBe("2026-12");
  });
  it("gives the UTC instant of 00:00 MSK on the 1st", () => {
    expect(monthStart(new Date("2026-12-12T10:00:00Z")).toISOString()).toBe("2026-11-30T21:00:00.000Z");
  });
});
```

- [ ] **Step 2: Run it** → FAIL (module not found).

- [ ] **Step 3: Implement** — `month.ts`:

```ts
// api/src/lib/shop/month.ts — monthly prize stock counts calendar months in Moscow time (UTC+3, no DST).
const MSK_MS = 3 * 3600_000;

/** "YYYY-MM" of `now` in Moscow. */
export const prizeMonth = (now: Date): string => new Date(now.getTime() + MSK_MS).toISOString().slice(0, 7);

/** The UTC instant of 00:00 MSK on the 1st of `now`'s Moscow month. */
export const monthStart = (now: Date): Date => new Date(Date.parse(`${prizeMonth(now)}-01T00:00:00Z`) - MSK_MS);
```

- [ ] **Step 4: Run** → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/shop/month.ts api/src/lib/shop/month.test.ts
git commit -m "api: месяц магазина по Москве"
```

---

### Task 4: Eligibility and ladder rules

**Files:**
- Create: `api/src/lib/shop/eligibility.ts`
- Test: `api/src/lib/shop/eligibility.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import { prizeBlocks, ladderBlock } from "./eligibility";
import { itemById } from "./catalog";

const now = new Date("2026-12-20T12:00:00Z");
describe("prizeBlocks", () => {
  it("passes a 30+ day account", () => {
    expect(prizeBlocks({ createdAt: new Date("2026-11-01T00:00:00Z"), now })).toEqual([]);
  });
  it("blocks a young account", () => {
    expect(prizeBlocks({ createdAt: new Date("2026-12-10T00:00:00Z"), now })).toEqual(["account_too_new"]);
  });
  it("counts exactly 30 days as old enough", () => {
    expect(prizeBlocks({ createdAt: new Date("2026-11-20T12:00:00Z"), now })).toEqual([]);
  });
});

describe("ladderBlock", () => {
  const shrimp = itemById("ocean-shrimp")!, fish = itemById("ocean-fish")!, neon = itemById("frame-neon")!;
  it("lets anyone take the first badge and any non-badge item", () => {
    expect(ladderBlock(shrimp, new Set())).toBeNull();
    expect(ladderBlock(neon, new Set())).toBeNull();
  });
  it("needs the previous badge", () => {
    expect(ladderBlock(fish, new Set())).toBe("ocean-shrimp");
    expect(ladderBlock(fish, new Set(["ocean-shrimp"]))).toBeNull();
  });
});
```

- [ ] **Step 2: Run it** → FAIL.

- [ ] **Step 3: Implement** — `eligibility.ts`:

```ts
// api/src/lib/shop/eligibility.ts — who may order a prize, and the «Океан» ladder order. Pure: routes pass the facts in.
import { OCEAN, type ShopItem } from "./catalog";

export const PRIZE_MIN_ACCOUNT_DAYS = 30;

/** A list so stricter rules (Telegram, check-ins, one prize a month) can be added later without changing callers. */
export type PrizeBlock = "account_too_new";

export interface PrizeFacts {
  createdAt: Date;
  now: Date;
}

export function prizeBlocks(f: PrizeFacts): PrizeBlock[] {
  const out: PrizeBlock[] = [];
  if (f.now.getTime() - f.createdAt.getTime() < PRIZE_MIN_ACCOUNT_DAYS * 86_400_000) out.push("account_too_new");
  return out;
}

/** The id of the badge that must be owned first, or null when `item` can be bought now. */
export function ladderBlock(item: ShopItem, owned: ReadonlySet<string>): string | null {
  if (item.slot !== "BADGE" || item.rank === 1) return null;
  const prev = OCEAN[item.rank! - 2];
  return owned.has(prev.id) ? null : prev.id;
}
```

- [ ] **Step 4: Run** → PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/shop/eligibility.ts api/src/lib/shop/eligibility.test.ts
git commit -m "api: правила доступа к призам и порядок «Океана»"
```

---

### Task 5: Schema

**Files:**
- Modify: `api/prisma/schema.prisma`
- Create: `api/prisma/migrations/<timestamp>_points_shop/migration.sql` (generated)

- [ ] **Step 1: Edit the schema.** In `model User` add after `pointsEntries PointsEntry[]`:

```prisma
  /// Equipped cosmetics (catalog ids from lib/shop/catalog.ts; must be in UserCosmetic). null = none.
  frameId       String?
  nickStyleId   String?
  badgeId       String?
  shopOrders    ShopOrder[]
  cosmetics     UserCosmetic[]
```

After `enum PointsReason { … }` add:

```prisma
// ─── Points shop (docs/superpowers/plans/2026-12-12-points-shop-roadmap.md) ───

enum ShopOrderStatus {
  NEW
  DONE
  /// Refunded (REFUND entry shop-refund:<id>); frees the stock and the user's monthly slot
  CANCELLED
}

/// A prize order (ticket/backing, merch). Cosmetics are not orders: they go straight to UserCosmetic.
model ShopOrder {
  id        String          @id @default(cuid())
  userId    String
  user      User            @relation(fields: [userId], references: [id], onDelete: Cascade)
  /// Catalog id (lib/shop/catalog.ts)
  itemId    String
  /// Points paid (the price at the time)
  price     Int
  /// "YYYY-MM" in Moscow time (lib/shop/month.ts)
  month     String
  status    ShopOrderStatus @default(NEW)
  /// From the user: room nickname / tournament wish
  details   String?
  /// From the operator: what was issued, or why cancelled
  note      String?
  /// Client UUID; the SPEND entry key is shop:<requestId>
  requestId String          @unique
  createdAt DateTime        @default(now())
  doneAt    DateTime?

  @@index([itemId, month])
  @@index([userId, month])
  @@index([status, createdAt])
}

model UserCosmetic {
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  itemId    String
  createdAt DateTime @default(now())

  @@id([userId, itemId])
}
```

Also extend the `PointsEntry.key` doc comment with `| shop:<requestId> (SPEND) | shop-refund:<orderId> (REFUND)`.

- [ ] **Step 2: Generate the migration** — `cd $WT/api && npx prisma migrate dev --name points_shop` → creates the migration and regenerates the client. Check `migration.sql` contains `CREATE TYPE "ShopOrderStatus"`, `CREATE TABLE "ShopOrder"`, `CREATE TABLE "UserCosmetic"`, three `ALTER TABLE "User" ADD COLUMN`.

- [ ] **Step 3: Type check** — `npx tsc --noEmit` → no errors.

- [ ] **Step 4: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/*_points_shop
git commit -m "api: таблицы заказов магазина и косметики, слоты экипировки"
```

---

### Task 6: `buyItem()`

**Files:**
- Create: `api/src/lib/shop/buy.ts`
- Test: `api/src/lib/shop/buy.test.ts`

- [ ] **Step 1: Write the failing test** — `buy.test.ts`:

```ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { buyItem } from "./buy";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

const now = new Date("2026-12-20T12:00:00Z");
const oldUser = { createdAt: new Date("2026-10-01T00:00:00Z"), points: 5000 };

function db(spec: FakeSpec, insertResult = 1) {
  const exec: { sql: string; values: unknown[] }[] = [];
  const calls: string[] = [];
  const rec = <T,>(name: string, v: T) => () => { calls.push(name); return v; };
  h.db = fakePrisma({
    "$executeRaw": (q: { sql: string; values: unknown[] }) => {
      exec.push(q);
      calls.push(q.sql.includes("pg_advisory_xact_lock") ? "lock" : "sql");
      return q.sql.includes("INSERT INTO \"PointsEntry\"") ? insertResult : 1;
    },
    "pointsEntry.findUnique": rec("findPrev", null),
    "user.findUniqueOrThrow": oldUser,
    "shopOrder.count": rec("count", 0),
    "userCosmetic.findMany": [],
    ...spec,
  });
  return Object.assign(exec, { calls });
}

describe("buyItem — prizes", () => {
  it("creates an order and spends the price", async () => {
    const created: unknown[] = [];
    const exec = db({ "shopOrder.create": (a: { data: unknown }) => { created.push(a.data); return { id: "o1" }; } });
    const r = await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", details: "nick: river_rat", now });
    expect(r).toEqual({ kind: "order", orderId: "o1", points: 5000 });
    expect(created[0]).toMatchObject({ userId: "u1", itemId: "ticket-5", price: 1500, month: "2026-12", requestId: "r1", details: "nick: river_rat" });
    expect(exec.some((q) => q.sql.includes("pg_advisory_xact_lock"))).toBe(true);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([-1500, "SPEND", "shop:r1"]));
  });

  it("takes the lock before anything else", async () => {
    const exec = db({ "shopOrder.create": { id: "o1" } });
    await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now });
    expect(exec.calls.slice(0, 3)).toEqual(["lock", "findPrev", "count"]);
  });

  it("a retry of a bought prize returns the original order and charges nothing", async () => {
    const exec = db({ "pointsEntry.findUnique": { userId: "u1", note: "ticket-5" }, "shopOrder.findUnique": { id: "o1" } });
    const r = await buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now });
    expect(r).toEqual({ kind: "order", orderId: "o1", points: 5000 });
    expect(exec.some((q) => q.sql.includes("INSERT"))).toBe(false);
  });

  it("refuses a requestId already spent on another item", async () => {
    db({ "pointsEntry.findUnique": { userId: "u1", note: "frame-neon" } });
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now }))
      .rejects.toMatchObject({ status: 409, code: "duplicate_request" });
  });

  it("refuses a requestId spent by another user", async () => {
    db({ "pointsEntry.findUnique": { userId: "u2", note: "ticket-5" } });
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now }))
      .rejects.toMatchObject({ status: 409, code: "duplicate_request" });
  });

  it("rolls back when the ledger says the key was already applied", async () => {
    db({ "shopOrder.create": { id: "o1" } }, 0);
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r1", now }))
      .rejects.toMatchObject({ status: 409, code: "duplicate_request" });
  });

  it("refuses when not eligible, listing the reasons", async () => {
    db({ "user.findUniqueOrThrow": { ...oldUser, createdAt: new Date("2026-12-10T00:00:00Z") } });
    await expect(buyItem({ userId: "u1", itemId: "ticket-5", requestId: "r2", now }))
      .rejects.toMatchObject({ status: 403, code: "not_eligible", details: { blocks: ["account_too_new"] } });
  });

  it("refuses when the month's stock is gone", async () => {
    db({ "shopOrder.count": 1 });
    await expect(buyItem({ userId: "u1", itemId: "ticket-50", requestId: "r3", now }))
      .rejects.toMatchObject({ status: 409, code: "out_of_stock" });
  });

  it("refuses merch that is not produced yet", async () => {
    db({});
    await expect(buyItem({ userId: "u1", itemId: "merch-cap", requestId: "r4", now }))
      .rejects.toMatchObject({ status: 409, code: "not_available" });
  });
});

describe("buyItem — cosmetics", () => {
  it("adds the item to the user's cosmetics", async () => {
    const owned: unknown[] = [];
    const exec = db({ "userCosmetic.create": (a: { data: unknown }) => { owned.push(a.data); return a.data; } });
    const r = await buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r5", now });
    expect(r).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 5000 });
    expect(owned).toEqual([{ userId: "u1", itemId: "frame-neon" }]);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([-400, "SPEND", "shop:r5"]));
  });

  it("a retry of a bought cosmetic returns the original result", async () => {
    const exec = db({ "pointsEntry.findUnique": { userId: "u1", note: "frame-neon" }, "userCosmetic.findMany": [{ itemId: "frame-neon" }] });
    const r = await buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r5", now });
    expect(r).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 5000 });
    expect(exec.some((q) => q.sql.includes("INSERT"))).toBe(false);
  });

  it("refuses an item already owned", async () => {
    db({ "userCosmetic.findMany": [{ itemId: "frame-neon" }] });
    await expect(buyItem({ userId: "u1", itemId: "frame-neon", requestId: "r6", now }))
      .rejects.toMatchObject({ status: 409, code: "already_owned" });
  });

  it("refuses an ocean badge out of order", async () => {
    db({});
    await expect(buyItem({ userId: "u1", itemId: "ocean-crab", requestId: "r7", now }))
      .rejects.toMatchObject({ status: 409, code: "ladder_order", details: { needs: "ocean-fish" } });
  });

  it("rejects an unknown item", async () => {
    db({});
    await expect(buyItem({ userId: "u1", itemId: "nope", requestId: "r8", now })).rejects.toMatchObject({ status: 404, code: "unknown_item" });
  });
});
```

- [ ] **Step 2: Check `HttpError`.** Open `api/src/lib/httpError.ts`. The tests expect `err.status`, `err.code` and `err.details`. If `HttpError` has no `details` field, add an optional 4th constructor argument `public details?: Record<string, unknown>` and make `errorHandler` (`api/src/middleware/errorHandler.ts`) include it in the JSON body as `details` when present. Run `npx vitest run src/middleware` to keep existing tests green.

- [ ] **Step 3: Run it** — `npx vitest run src/lib/shop/buy.test.ts` → FAIL (module not found).

- [ ] **Step 4: Implement** — `buy.ts`:

```ts
// api/src/lib/shop/buy.ts — one purchase = one transaction under a shop-wide advisory lock (no overselling, no double prize).
import { prisma } from "../prisma";
import { HttpError } from "../httpError";
import { applyPoints } from "../points/ledger";
import { itemById, isPrize } from "./catalog";
import { prizeMonth } from "./month";
import { ladderBlock, prizeBlocks } from "./eligibility";

export interface BuyInput { userId: string; itemId: string; requestId: string; details?: string | null; now: Date }
export type BuyResult =
  | { kind: "order"; orderId: string; points: number }
  | { kind: "cosmetic"; itemId: string; points: number };

export async function buyItem(b: BuyInput): Promise<BuyResult> {
  const item = itemById(b.itemId);
  if (!item) throw new HttpError(404, "unknown_item", "No such item");
  if (item.soon) throw new HttpError(409, "not_available", "Not available yet");
  const month = prizeMonth(b.now);

  return prisma.$transaction(async (tx) => {
    // One lock per shop month (stock is counted per month); cosmetics wait on it too, harmless at this volume.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`shop:${month}`}))`;
    const key = `shop:${b.requestId}`;
    const balance = async () => (await tx.user.findUniqueOrThrow({ where: { id: b.userId }, select: { points: true } })).points;
    const duplicate = () => new HttpError(409, "duplicate_request", "Request id already used");

    // The same request again: a network retry of a purchase that went through returns the original result;
    // a requestId spent on something else must not get a free item.
    const prev = await tx.pointsEntry.findUnique({ where: { key }, select: { userId: true, note: true } });
    if (prev) {
      if (prev.userId !== b.userId || prev.note !== item.id) throw duplicate();
      if (!isPrize(item)) return { kind: "cosmetic", itemId: item.id, points: await balance() };
      const order = await tx.shopOrder.findUnique({ where: { requestId: b.requestId }, select: { id: true } });
      if (!order) throw duplicate();
      return { kind: "order", orderId: order.id, points: await balance() };
    }

    const user = await tx.user.findUniqueOrThrow({ where: { id: b.userId }, select: { createdAt: true } });

    if (isPrize(item)) {
      const blocks = prizeBlocks({ createdAt: user.createdAt, now: b.now });
      if (blocks.length) throw new HttpError(403, "not_eligible", "Prize rules not met", { blocks });
      const sold = await tx.shopOrder.count({ where: { itemId: item.id, month, status: { not: "CANCELLED" } } });
      if (sold >= item.monthlyStock!) throw new HttpError(409, "out_of_stock", "Sold out this month");
      const order = await tx.shopOrder.create({
        data: { userId: b.userId, itemId: item.id, price: item.price, month, requestId: b.requestId, details: b.details ?? null },
        select: { id: true },
      });
      if (!(await applyPoints(tx, { userId: b.userId, delta: -item.price, reason: "SPEND", key, note: item.id }))) throw duplicate();
      return { kind: "order", orderId: order.id, points: await balance() };
    }

    const owned = new Set((await tx.userCosmetic.findMany({ where: { userId: b.userId }, select: { itemId: true } })).map((c) => c.itemId));
    if (owned.has(item.id)) throw new HttpError(409, "already_owned", "Already owned");
    const needs = ladderBlock(item, owned);
    if (needs) throw new HttpError(409, "ladder_order", "Buy the previous badge first", { needs });
    await tx.userCosmetic.create({ data: { userId: b.userId, itemId: item.id } });
    if (!(await applyPoints(tx, { userId: b.userId, delta: -item.price, reason: "SPEND", key, note: item.id }))) throw duplicate();
    return { kind: "cosmetic", itemId: item.id, points: await balance() };
  });
}
```

Note on retries: a purchase is looked up first by its ledger key `shop:<requestId>`. Same user and same item → a network retry: the original result is returned and nothing is created or charged. Any other use of the id (another item or user), or `applyPoints` reporting the key already applied, → `409 duplicate_request` (the throw rolls the transaction back, so no free item). The `P2002` on `ShopOrder.requestId` can then only come from a race outside the lock and is mapped by the generic handler.

- [ ] **Step 5: Run** — `npx vitest run src/lib/shop/buy.test.ts` → PASS. If the fake returns the same `user.findUniqueOrThrow` fixture for both reads, the `points` in results is 5000 — that is what the tests expect.

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/shop/buy.ts api/src/lib/shop/buy.test.ts api/src/lib/httpError.ts api/src/middleware/errorHandler.ts
git commit -m "api: покупка в магазине очков — призы со стоком и косметика"
```

---

### Task 7: Contracts

**Files:**
- Create: `api/src/contracts/shop.ts`
- Modify: `api/src/contracts/index.ts`, `web/src/types/contracts.d.ts` (generated)

- [ ] **Step 1: Write the contracts** — `shop.ts`:

```ts
// api/src/contracts/shop.ts — GET /shop, GET /me/shop, POST /me/shop/buy, POST /me/shop/equip (routes/shop.ts, routes/me-shop.ts).
import { z } from "zod";

export const shopItemSchema = z.object({
  id: z.string(),
  category: z.enum(["TOURNEY", "MERCH", "PROFILE"]),
  title: z.string(),
  titleEn: z.string(),
  price: z.int(),
  usd: z.int().nullable(),
  slot: z.enum(["FRAME", "NICK", "BADGE"]).nullable(),
  rank: z.int().nullable().describe("BADGE: place in the «Океан» ladder"),
  soon: z.boolean(),
  stock: z.int().nullable().describe("Prizes: monthly stock"),
  left: z.int().nullable().describe("Prizes: left this month"),
});

export const shopSchema = z.object({
  month: z.string().describe("YYYY-MM, Moscow time"),
  items: z.array(shopItemSchema),
});

export const prizeBlockSchema = z.enum(["account_too_new"]);

export const myShopSchema = z.object({
  points: z.int(),
  owned: z.array(z.string()).describe("Catalog ids of owned cosmetics"),
  equipped: z.object({ frame: z.string().nullable(), nick: z.string().nullable(), badge: z.string().nullable() }),
  prizeBlocks: z.array(prizeBlockSchema).describe("Empty = may order a prize now"),
  orders: z.array(z.object({
    id: z.string(), itemId: z.string(), price: z.int(), status: z.enum(["NEW", "DONE", "CANCELLED"]),
    details: z.string().nullable(), note: z.string().nullable(), createdAt: z.string(),
  })).describe("Prize orders, newest first (20)"),
});

export const buyBodySchema = z.object({
  itemId: z.string().max(40),
  requestId: z.uuid(),
  details: z.string().trim().max(200).nullish(),
});

export const buyResultSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("order"), orderId: z.string(), points: z.int() }),
  z.object({ kind: z.literal("cosmetic"), itemId: z.string(), points: z.int() }),
]);

export const equipBodySchema = z.object({
  slot: z.enum(["FRAME", "NICK", "BADGE"]),
  itemId: z.string().max(40).nullable().describe("null = take off"),
});
```

- [ ] **Step 2: Register them** — open `api/src/contracts/index.ts`, follow how `activity.ts` schemas are imported and listed (the generator emits every registered schema), and add `shopItemSchema, shopSchema, myShopSchema, buyBodySchema, buyResultSchema, equipBodySchema, prizeBlockSchema` the same way.

- [ ] **Step 3: Generate** — `cd $WT/api && npm run contracts && npx vitest run src/contracts` → PASS; `git diff --stat web/src/types/contracts.d.ts` shows the new types.

- [ ] **Step 4: Commit**

```bash
git add api/src/contracts/shop.ts api/src/contracts/index.ts web/src/types/contracts.d.ts
git commit -m "api: контракты магазина очков"
```

---

### Task 8: `GET /shop` (public)

**Files:**
- Create: `api/src/routes/shop.ts`, `api/src/routes/shop.test.ts`
- Modify: `api/src/index.ts`

- [ ] **Step 1: Write the failing test** — `shop.test.ts` (server setup copied from `routes/points.test.ts`):

```ts
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import shopRouter from "./shop";
import { fakePrisma } from "../../test/fakePrisma";
import { shopSchema } from "../contracts/shop";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/shop", shopRouter);
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("GET /shop", () => {
  it("returns the catalog with what is left this month", async () => {
    h.db = fakePrisma({ "shopOrder.groupBy": [{ itemId: "ticket-5", _count: { _all: 7 } }] });
    const body = shopSchema.parse(await (await fetch(`${base}/shop`)).json());
    expect(body.items).toHaveLength(41);
    expect(body.items.find((i) => i.id === "ticket-5")).toMatchObject({ stock: 40, left: 33, usd: 5 });
    expect(body.items.find((i) => i.id === "ticket-50")).toMatchObject({ stock: 1, left: 1 });
    expect(body.items.find((i) => i.id === "frame-neon")).toMatchObject({ stock: null, left: null, slot: "FRAME" });
  });
});
```

- [ ] **Step 2: Run it** → FAIL.

- [ ] **Step 3: Implement** — `shop.ts`:

```ts
// api/src/routes/shop.ts — GET /shop: the catalog with this month's stock left (public, no auth).
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { CATALOG, isPrize } from "../lib/shop/catalog";
import { prizeMonth } from "../lib/shop/month";

const router = Router();

router.get("/", asyncHandler(async (_req, res) => {
  const month = prizeMonth(new Date());
  const sold = await prisma.shopOrder.groupBy({ by: ["itemId"], where: { month, status: { not: "CANCELLED" } }, _count: { _all: true } });
  const soldBy = new Map(sold.map((s) => [s.itemId, s._count._all]));
  res.json({
    month,
    items: CATALOG.map((i) => {
      const prize = isPrize(i);
      return {
        id: i.id, category: i.category, title: i.title, titleEn: i.titleEn, price: i.price,
        usd: i.usd ?? null, slot: i.slot ?? null, rank: i.rank ?? null, soon: !!i.soon,
        stock: prize ? i.monthlyStock! : null,
        left: prize ? Math.max(0, i.monthlyStock! - (soldBy.get(i.id) ?? 0)) : null,
      };
    }),
  });
}));

export default router;
```

- [ ] **Step 4: Mount** — in `api/src/index.ts` import `shopRouter from "./routes/shop"` next to `pointsRouter` and add `app.use("/shop", shopRouter);` after `app.use("/points", pointsRouter);`.

- [ ] **Step 5: Run** — `npx vitest run src/routes/shop.test.ts` → PASS; `npx tsc --noEmit` → clean.

- [ ] **Step 6: Commit**

```bash
git add api/src/routes/shop.ts api/src/routes/shop.test.ts api/src/index.ts
git commit -m "api: GET /shop — каталог и остаток на месяц"
```

---

### Task 9: `/me/shop`, buy, equip

**Files:**
- Create: `api/src/routes/me-shop.ts`, `api/src/routes/me-shop.test.ts`
- Modify: `api/src/routes/me.ts`

- [ ] **Step 1: Write the failing test** — `me-shop.test.ts`. Copy the header, token, server setup and `call()` helper from `api/src/routes/me-activity.test.ts` verbatim, replacing `meActivityRouter` with `meShopRouter` from `./me-shop`, the secret/sub with `"me-shop-test-secret"` / `"g-ms"`, and the contract imports with `import { myShopSchema, buyResultSchema } from "../contracts/shop";`. Also mock the buy function:

```ts
const buy = vi.hoisted(() => ({ fn: vi.fn() }));
vi.mock("../lib/shop/buy", () => ({ buyItem: buy.fn }));
```

Tests:

```ts
describe("GET /me/shop", () => {
  it("returns owned, equipped, prize blocks and orders", async () => {
    const res = await call({
      "user.findUniqueOrThrow": { points: 2400, createdAt: new Date(Date.now() - 5 * 86_400_000), frameId: "frame-neon", nickStyleId: null, badgeId: null },
      "userCosmetic.findMany": [{ itemId: "frame-neon" }],
      "shopOrder.findMany": [],
    }, "/me/shop");
    const body = myShopSchema.parse(await res.json());
    expect(body).toMatchObject({ points: 2400, owned: ["frame-neon"], equipped: { frame: "frame-neon", nick: null, badge: null }, prizeBlocks: ["account_too_new"] });
  });
});

describe("POST /me/shop/buy", () => {
  it("passes the body to buyItem and returns its result", async () => {
    buy.fn.mockResolvedValueOnce({ kind: "cosmetic", itemId: "frame-neon", points: 840 });
    const res = await call({}, "/me/shop/buy", "POST", true, { itemId: "frame-neon", requestId: "6f1c8c3e-1b1a-4b7e-9a51-2d8a3f1e9c11" });
    expect(buyResultSchema.parse(await res.json())).toEqual({ kind: "cosmetic", itemId: "frame-neon", points: 840 });
    expect(buy.fn).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", itemId: "frame-neon" }));
  });
  it("rejects a bad body", async () => {
    const res = await call({}, "/me/shop/buy", "POST", true, { itemId: "frame-neon", requestId: "nope" });
    expect(res.status).toBe(400);
  });
});

describe("POST /me/shop/equip", () => {
  it("equips an owned item of the right slot", async () => {
    let data: unknown;
    const res = await call({
      "userCosmetic.findUnique": { itemId: "nick-pink" },
      "user.update": (a: { data: unknown }) => { data = a.data; return {}; },
    }, "/me/shop/equip", "POST", true, { slot: "NICK", itemId: "nick-pink" });
    expect(res.status).toBe(200);
    expect(data).toEqual({ nickStyleId: "nick-pink" });
  });
  it("refuses an item not owned", async () => {
    const res = await call({ "userCosmetic.findUnique": null }, "/me/shop/equip", "POST", true, { slot: "FRAME", itemId: "frame-gold" });
    expect(res.status).toBe(409);
  });
  it("refuses an item of another slot", async () => {
    const res = await call({}, "/me/shop/equip", "POST", true, { slot: "FRAME", itemId: "nick-pink" });
    expect(res.status).toBe(400);
  });
  it("takes an item off with null", async () => {
    let data: unknown;
    await call({ "user.update": (a: { data: unknown }) => { data = a.data; return {}; } }, "/me/shop/equip", "POST", true, { slot: "BADGE", itemId: null });
    expect(data).toEqual({ badgeId: null });
  });
});
```

If `call()` in the copied helper does not pass `body`/`method`, extend it the same way `me-activity.test.ts` does (it already supports `method`, `auth`, `body`).

- [ ] **Step 2: Run it** → FAIL.

- [ ] **Step 3: Implement** — `me-shop.ts`:

```ts
// api/src/routes/me-shop.ts — my side of the points shop. Mounted inside routes/me.ts, behind its requireAuth.
import { Router } from "express";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import type { AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { Prisma } from "../generated/prisma/client";
import { buyBodySchema, equipBodySchema } from "../contracts/shop";
import { buyItem } from "../lib/shop/buy";
import { itemById } from "../lib/shop/catalog";
import { prizeBlocks } from "../lib/shop/eligibility";

const router = Router();
const SLOT_COLUMN = { FRAME: "frameId", NICK: "nickStyleId", BADGE: "badgeId" } as const;

// GET /me/shop
router.get("/shop", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const [u, owned, orders] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { points: true, createdAt: true, frameId: true, nickStyleId: true, badgeId: true } }),
    prisma.userCosmetic.findMany({ where: { userId }, select: { itemId: true }, orderBy: { createdAt: "asc" } }),
    prisma.shopOrder.findMany({
      where: { userId }, orderBy: { createdAt: "desc" }, take: 20,
      select: { id: true, itemId: true, price: true, status: true, details: true, note: true, createdAt: true },
    }),
  ]);
  res.json({
    points: u.points,
    owned: owned.map((o) => o.itemId),
    equipped: { frame: u.frameId, nick: u.nickStyleId, badge: u.badgeId },
    prizeBlocks: prizeBlocks({ createdAt: u.createdAt, now: new Date() }),
    orders: orders.map((o) => ({ ...o, createdAt: o.createdAt.toISOString() })),
  });
}));

// POST /me/shop/buy {itemId, requestId, details?}
router.post("/shop/buy", asyncHandler(async (req: AuthRequest, res) => {
  if (req.userBanned) return sendError(res, 403, "banned", "Banned users cannot spend points");
  const body = buyBodySchema.safeParse(req.body);
  if (!body.success) return sendError(res, 400, "invalid_body", "itemId and a UUID requestId required");
  try {
    res.json(await buyItem({ userId: req.userId!, ...body.data, now: new Date() }));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return sendError(res, 409, "duplicate_request", "Already processed");
    throw e;
  }
}));

// POST /me/shop/equip {slot, itemId|null}
router.post("/shop/equip", asyncHandler(async (req: AuthRequest, res) => {
  const body = equipBodySchema.safeParse(req.body);
  if (!body.success) return sendError(res, 400, "invalid_body", "slot and itemId (or null) required");
  const { slot, itemId } = body.data;
  if (itemId !== null) {
    if (itemById(itemId)?.slot !== slot) return sendError(res, 400, "wrong_slot", "Item does not fit this slot");
    const own = await prisma.userCosmetic.findUnique({ where: { userId_itemId: { userId: req.userId!, itemId } }, select: { itemId: true } });
    if (!own) return sendError(res, 409, "not_owned", "Buy it first");
  }
  await prisma.user.update({ where: { id: req.userId! }, data: { [SLOT_COLUMN[slot]]: itemId } });
  res.json({ ok: true });
}));

export default router;
```

If `sendError` returns `void` and TypeScript complains about `return sendError(...)` in an async handler, write `{ sendError(...); return; }` as `me.ts` does.

- [ ] **Step 4: Mount** — in `api/src/routes/me.ts` add `import meShopRouter from "./me-shop";` next to the other `me-*` imports and `router.use(meShopRouter);` after `router.use(meNotificationsRouter);`.

- [ ] **Step 5: Run** — `npx vitest run src/routes/me-shop.test.ts src/routes/me.test.ts` → PASS; `npx tsc --noEmit` → clean.

- [ ] **Step 6: Commit**

```bash
git add api/src/routes/me-shop.ts api/src/routes/me-shop.test.ts api/src/routes/me.ts
git commit -m "api: /me/shop — мои покупки, обмен очков, экипировка косметики"
```

---

### Task 9b: Telegram alert to the owner on a new order

Owner, 2026-12-12: «да мне бы присылать» — every new prize order sends a Telegram message to the admins. It goes through the login bot (`TELEGRAM_BOT_TOKEN`, `api/src/lib/notify/telegram.ts → sendTelegram`) to every user with `role = ADMIN` and a linked `telegramId`. No new env. The alert is sent after the purchase transaction commits, never fails or delays the purchase (fire-and-forget, errors only logged).

**Files:**
- Create: `api/src/lib/shop/alert.ts`, `api/src/lib/shop/alert.test.ts`
- Modify: `api/src/routes/me-shop.ts` (call it after a successful prize order)

- [ ] **Step 1: Write the failing test** — `alert.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { alertNewOrder, orderAlertMessage } from "./alert";
import { setTelegramFetch } from "../notify/telegram";
import { fakePrisma } from "../../../test/fakePrisma";

afterEach(() => { setTelegramFetch(null); vi.unstubAllEnvs(); });

const order = { id: "o1", itemId: "ticket-5", price: 1500, details: "room nick: river_rat", user: { nickname: "river_rat", email: "a@b.c", telegramUsername: "rr" } };

describe("orderAlertMessage", () => {
  it("names the item, the price, the user and the details", () => {
    const m = orderAlertMessage(order);
    expect(m.title).toBe("Новый заказ: Билет или бэкинг $5");
    expect(m.body).toContain("1 500 очков");
    expect(m.body).toContain("river_rat");
    expect(m.body).toContain("@rr");
    expect(m.body).toContain("room nick: river_rat");
    expect(m.body).toContain("nr-admin shop done o1");
  });
});

describe("alertNewOrder", () => {
  it("sends to every admin with Telegram", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
    h.db = fakePrisma({ "shopOrder.findUnique": order, "user.findMany": [{ telegramId: "100" }, { telegramId: "200" }] });
    const sent: string[] = [];
    setTelegramFetch((async (_u: unknown, init?: RequestInit) => { sent.push(JSON.parse(String(init!.body)).chat_id); return new Response("{}"); }) as typeof fetch);
    await alertNewOrder("o1");
    expect(sent).toEqual(["100", "200"]);
  });

  it("does nothing without a bot token", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    h.db = fakePrisma({});
    await expect(alertNewOrder("o1")).resolves.toBeUndefined();
  });

  it("never throws", async () => {
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
    h.db = fakePrisma({ "shopOrder.findUnique": () => { throw new Error("db down"); } });
    await expect(alertNewOrder("o1")).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run it** — `npx vitest run src/lib/shop/alert.test.ts` → FAIL (module not found).

- [ ] **Step 3: Implement** — `alert.ts`:

```ts
// api/src/lib/shop/alert.ts — a new prize order pings the admins in Telegram (login bot). Never throws: the order is already paid.
import { prisma } from "../prisma";
import { sendTelegram, type Message } from "../notify/telegram";
import { frontendBase } from "../notify/texts";
import { itemById } from "./catalog";

type OrderForAlert = {
  id: string; itemId: string; price: number; details: string | null;
  user: { nickname: string | null; email: string | null; telegramUsername: string | null };
};

export function orderAlertMessage(o: OrderForAlert): Message {
  const who = [o.user.nickname, o.user.email, o.user.telegramUsername ? `@${o.user.telegramUsername}` : null].filter(Boolean).join(" · ");
  const lines = [
    `${o.price.toLocaleString("ru-RU").replace(/\u00a0/g, " ")} очков`,
    who || "без имени",
    o.details ? `«${o.details}»` : null,
    `Выдать: nr-admin shop done ${o.id} --note '…'`,
  ].filter(Boolean);
  return { title: `Новый заказ: ${itemById(o.itemId)?.title ?? o.itemId}`, body: lines.join("\n"), url: frontendBase() };
}

export async function alertNewOrder(orderId: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  try {
    const [order, admins] = await Promise.all([
      prisma.shopOrder.findUnique({
        where: { id: orderId },
        select: { id: true, itemId: true, price: true, details: true, user: { select: { nickname: true, email: true, telegramUsername: true } } },
      }),
      prisma.user.findMany({ where: { role: "ADMIN", telegramId: { not: null } }, select: { telegramId: true } }),
    ]);
    if (!order) return;
    const m = orderAlertMessage(order);
    for (const a of admins) await sendTelegram(token, a.telegramId!, m);
  } catch (e) {
    console.warn("[shop] order alert failed:", e instanceof Error ? e.message : e);
  }
}
```

(`toLocaleString("ru-RU")` puts a no-break space between thousands; it is replaced with a plain space so the text reads «1 500». If the test fails on it, check the exact separator Node produces and adjust the replace.)

- [ ] **Step 4: Call it** — in `api/src/routes/me-shop.ts`, `POST /shop/buy`: after `buyItem` resolves, if `result.kind === "order"`, call `void alertNewOrder(result.orderId);` before `res.json(result)`. Add `import { alertNewOrder } from "../lib/shop/alert";`. In `me-shop.test.ts` mock it (`vi.mock("../lib/shop/alert", () => ({ alertNewOrder: alert.fn }))` with a hoisted `alert.fn = vi.fn()`) and add a test: a buy that returns `{ kind: "order", orderId: "o9", points: 10 }` calls `alert.fn` with `"o9"`; a cosmetic buy doesn't call it.

- [ ] **Step 5: Run** — `npx vitest run src/lib/shop src/routes/me-shop.test.ts` → PASS; `npx tsc --noEmit` → clean.

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/shop/alert.ts api/src/lib/shop/alert.test.ts api/src/routes/me-shop.ts api/src/routes/me-shop.test.ts
git commit -m "api: новый заказ в магазине — сообщение админам в Telegram"
```

---

### Task 10: Operator fulfilment API

**Files:**
- Create: `api/src/routes/agent/shop.ts`, `api/src/routes/agent/shop.test.ts`
- Modify: `api/src/routes/agent/index.ts`

- [ ] **Step 1: Write the failing test** — `agent/shop.test.ts`. Server setup like `routes/points.test.ts` but mounting the router directly (the agent secret middleware is tested elsewhere): `app.use(express.json()); app.use("/agent", shopRouter); app.use(errorHandler);` with `import { errorHandler } from "../../middleware/errorHandler";` and `vi.mock("../../lib/prisma", …)`, fake from `"../../../test/fakePrisma"`.

```ts
describe("agent shop orders", () => {
  it("lists NEW orders with the user's email and telegram", async () => {
    h.db = fakePrisma({ "shopOrder.findMany": [{
      id: "o1", itemId: "ticket-5", price: 1500, month: "2026-12", status: "NEW", details: "nick river_rat", note: null,
      createdAt: new Date("2026-12-12T10:00:00Z"), user: { id: "u1", email: "a@b.c", nickname: "river_rat", telegramUsername: "rr" },
    }] });
    const body = await (await fetch(`${base}/agent/shop/orders?status=NEW`)).json();
    expect(body.orders[0]).toMatchObject({ id: "o1", itemId: "ticket-5", user: { email: "a@b.c", telegramUsername: "rr" } });
  });

  it("marks an order done with a note", async () => {
    let data: unknown;
    h.db = fakePrisma({
      "shopOrder.findUnique": { id: "o1", status: "NEW", userId: "u1", price: 1500 },
      "shopOrder.update": (a: { data: unknown }) => { data = a.data; return { id: "o1" }; },
    });
    const res = await fetch(`${base}/agent/shop/orders/o1/done`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "GG ticket sent" }) });
    expect(res.status).toBe(200);
    expect(data).toMatchObject({ status: "DONE", note: "GG ticket sent" });
  });

  it("cancels with a refund", async () => {
    const exec: { sql: string; values: unknown[] }[] = [];
    h.db = fakePrisma({
      "shopOrder.findUnique": { id: "o1", status: "NEW", userId: "u1", price: 1500 },
      "shopOrder.update": { id: "o1" },
      "$executeRaw": (q: { sql: string; values: unknown[] }) => { exec.push(q); return 1; },
    });
    const res = await fetch(`${base}/agent/shop/orders/o1/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "tournament cancelled" }) });
    expect(res.status).toBe(200);
    expect(exec.find((q) => q.sql.includes("INSERT INTO \"PointsEntry\""))!.values).toEqual(expect.arrayContaining([1500, "REFUND", "shop-refund:o1"]));
  });

  it("refuses to touch a finished order", async () => {
    h.db = fakePrisma({ "shopOrder.findUnique": { id: "o1", status: "DONE", userId: "u1", price: 1500 } });
    const res = await fetch(`${base}/agent/shop/orders/o1/cancel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ note: "x" }) });
    expect(res.status).toBe(409);
  });
});
```

- [ ] **Step 2: Run it** → FAIL.

- [ ] **Step 3: Implement** — `agent/shop.ts`:

```ts
// api/src/routes/agent/shop.ts — operator side of the points shop (nr-admin shop orders | done | cancel).
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { applyPoints } from "../../lib/points/ledger";

const router = Router();
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const STATUSES = new Set(["NEW", "DONE", "CANCELLED"]);

// GET /agent/shop/orders?status=NEW — oldest first, 100
router.get("/shop/orders", asyncHandler(async (req, res) => {
  const status = str(req.query.status);
  if (status && !STATUSES.has(status)) { sendError(res, 400, "invalid_status", "status: NEW | DONE | CANCELLED"); return; }
  const orders = await prisma.shopOrder.findMany({
    where: status ? { status: status as "NEW" | "DONE" | "CANCELLED" } : {},
    orderBy: { createdAt: "asc" }, take: 100,
    select: {
      id: true, itemId: true, price: true, month: true, status: true, details: true, note: true, createdAt: true,
      user: { select: { id: true, email: true, nickname: true, telegramUsername: true } },
    },
  });
  res.json({ orders });
}));

async function openOrder(id: string) {
  return prisma.shopOrder.findUnique({ where: { id }, select: { id: true, status: true, userId: true, price: true } });
}

// POST /agent/shop/orders/:id/done {note}
router.post("/shop/orders/:id/done", asyncHandler(async (req, res) => {
  const note = str(req.body?.note);
  if (!note) { sendError(res, 400, "invalid_body", "note required: what was issued"); return; }
  const o = await openOrder(req.params.id as string);
  if (!o) { sendError(res, 404, "not_found", "Order not found"); return; }
  if (o.status !== "NEW") { sendError(res, 409, "not_new", `Order is ${o.status}`); return; }
  await prisma.shopOrder.update({ where: { id: o.id }, data: { status: "DONE", note, doneAt: new Date() } });
  res.json({ id: o.id, status: "DONE" });
}));

// POST /agent/shop/orders/:id/cancel {note} — refunds the price
router.post("/shop/orders/:id/cancel", asyncHandler(async (req, res) => {
  const note = str(req.body?.note);
  if (!note) { sendError(res, 400, "invalid_body", "note required: why cancelled"); return; }
  const o = await openOrder(req.params.id as string);
  if (!o) { sendError(res, 404, "not_found", "Order not found"); return; }
  if (o.status !== "NEW") { sendError(res, 409, "not_new", `Order is ${o.status}`); return; }
  await prisma.$transaction(async (tx) => {
    await tx.shopOrder.update({ where: { id: o.id }, data: { status: "CANCELLED", note, doneAt: new Date() } });
    await applyPoints(tx, { userId: o.userId, delta: o.price, reason: "REFUND", key: `shop-refund:${o.id}`, note: `shop: ${note}` });
  });
  res.json({ id: o.id, status: "CANCELLED" });
}));

export default router;
```

Add `"user"` is already in `RELATIONS` of `fakePrisma`, so the nested `user` select projects correctly.

- [ ] **Step 4: Mount** — in `api/src/routes/agent/index.ts`: `import shop from "./shop";` and `router.use(shop);` after `router.use(markets);`.

- [ ] **Step 5: Run** — `npx vitest run src/routes/agent` → PASS; `npx tsc --noEmit` → clean.

- [ ] **Step 6: Commit**

```bash
git add api/src/routes/agent/shop.ts api/src/routes/agent/shop.test.ts api/src/routes/agent/index.ts
git commit -m "api: выдача и отмена заказов магазина оператором (с возвратом очков)"
```

---

### Task 11: CLI `nr-admin shop …`

**Files:**
- Modify: `parser/src/newsroom/cli.ts`, `parser/src/newsroom/guard.ts`, `parser/src/newsroom/cli.test.ts`

- [ ] **Step 1: Write the failing tests** — in `cli.test.ts`, next to the `points adjust` tests (same `run`/`calls` helpers):

```ts
it("shop orders passes the status filter", async () => {
  await run(["shop", "orders", "--status", "NEW"], { operator: true });
  expect(calls.some((x) => x.url === "http://api/agent/shop/orders?status=NEW")).toBe(true);
});
it("shop done sends the note", async () => {
  await run(["shop", "done", "o1", "--note", "ticket sent"], { operator: true });
  expect(calls.find((x) => x.url === "http://api/agent/shop/orders/o1/done")!.body).toEqual({ note: "ticket sent" });
});
it("shop cancel sends the note", async () => {
  await run(["shop", "cancel", "o1", "--note", "no tournament"], { operator: true });
  expect(calls.find((x) => x.url === "http://api/agent/shop/orders/o1/cancel")!.body).toEqual({ note: "no tournament" });
});
it("shop commands are operator-only", async () => {
  await expect(run(["shop", "done", "o1", "--note", "x"])).rejects.toThrow(/operator command/);
});
```

(Match the exact shape of the neighbouring tests: if `run` without `{ operator: true }` is how agent mode is simulated, keep that.)

- [ ] **Step 2: Run** — `cd $WT/parser && npx vitest run src/newsroom/cli.test.ts` → the 4 new tests FAIL.

- [ ] **Step 3: Implement**
  - `guard.ts`: add `"shop orders", "shop done", "shop cancel"` to `OPERATOR_COMMANDS` (orders show users' e-mails).
  - `cli.ts` help text, after the `points check` line:

```
shop orders [--status NEW|DONE|CANCELLED]   (operator) prize orders, oldest first
shop done <orderId> --note '<what was issued>'   (operator)
shop cancel <orderId> --note '<why>'   (operator) refunds the points
```

  - `cli.ts` switch, after `case "points check":`:

```ts
    case "shop orders": return api().get(`/agent/shop/orders${typeof flags.status === "string" ? `?status=${enc(flags.status)}` : ""}`);
    case "shop done": return api().post(`/agent/shop/orders/${enc(pos())}/done`, { note: need(flags, "note") });
    case "shop cancel": return api().post(`/agent/shop/orders/${enc(pos())}/cancel`, { note: need(flags, "note") });
```

  If the CLI resolves commands from a list of known two-word commands, add `"shop orders", "shop done", "shop cancel"` there too (search `"points check"` in `cli.ts` for every place it is listed).

- [ ] **Step 4: Run** — `npx vitest run src/newsroom` → PASS (including `preamble.test.ts` / guard tests).

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/cli.ts parser/src/newsroom/guard.ts parser/src/newsroom/cli.test.ts
git commit -m "nr-admin: shop orders / done / cancel"
```

---

### Task 12: Full check and PR

- [ ] **Step 1:** `cd $WT/api && npx vitest run && npx tsc --noEmit` → all green. `cd $WT/parser && npx vitest run` → green.
- [ ] **Step 2: Manual smoke on local dev** — `cd $WT/api && npm run dev`, then:
  - `curl -s localhost:4000/shop | jq '.items[0]'` → `ticket-5` with `left: 40`.
  - With a dev user token (as in `me.test.ts`/local login): `GET /me/shop` shows `prizeBlocks` (`["account_too_new"]` for a fresh user); buy `frame-neon` with a fresh UUID → `kind: cosmetic`, balance down by 400; equip it → `GET /me/shop` shows `equipped.frame = "frame-neon"`.
  - `DOTENV_CONFIG_PATH=… parser/bin/nr-admin shop orders` against local → `{ orders: [] }`.
- [ ] **Step 3: Push and open the PR** (only when the owner asks to push): branch `feat/points-shop-1`, title «Магазин очков 1 — API: каталог, покупки, сток, выдача», body lists the decisions above and «Web — part 2».

---

## Self-review notes

- Spec coverage: bonus 15 (T1), prices/stock/merch soon/34 cosmetics (T2), MSK month (T3), 30-day rule + ladder (T4, T6), tables/equip (T5, T9), stock left public (T8), fulfilment + refund (T10, T11). Achievements, comment likes, rendering cosmetics and the web are later plans (roadmap 2–5).
- Names used across tasks: `itemById`, `isPrize`, `OCEAN`, `prizeMonth`, `monthStart`, `prizeBlocks`, `ladderBlock`, `buyItem`, `SLOT_COLUMN`; contracts `shopSchema`, `myShopSchema`, `buyBodySchema`, `buyResultSchema`, `equipBodySchema`.
