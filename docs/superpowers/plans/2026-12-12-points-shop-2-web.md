# Points shop 2 — Web: `/shop`, cosmetics catalog, buying, header popover — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Users see what points are for and spend them: the `/shop` page (desktop + mobile) with tickets, merch («Скоро»), profile cosmetics, buying with a dialog, «Мои заказы»; the full cosmetics catalog `/shop/profile` with equip/take off; a popover on the header points chip (earn / spend / progress / «В магазин» / «История очков»); a «На что потратить» row on `/predictions`; shop purchases named in the points history.

**Architecture:** Part 2 of 6 — roadmap `docs/superpowers/plans/2026-12-12-points-shop-roadmap.md`; the API is part 1 (merged, PR #68): `GET /shop`, `GET /me/shop`, `POST /me/shop/buy`, `POST /me/shop/equip`. Design: Doop canvas «PokerLife — Redesign», section «§ 8 Очки»: shop `arHZBVq5K_` (desktop) / `9U6cHfv3WT` (mobile), popover `Chd2C9loUs`, cosmetics catalog `vSeHaMmtJP`. Web is FSD (`web/AGENTS.md`): entity `shop` (queries, pure helpers), entity `cosmetic` (how frames / nick styles / «Океан» badges look — part 3 reuses it to draw them on every user), features `buy-item` and `equip-cosmetic`, widgets `shop` and `shop-cosmetics`, routes `app/[locale]/shop` and `app/[locale]/shop/profile`. The header chip (legacy `src/components/predictions/points-chip.tsx`) gets a base-ui Popover. One small API change: the points history names the shop item of a `SPEND`/`REFUND` entry.

**Tech Stack:** Next.js 16 App Router, TanStack Query, next-intl (RU default at `/`, EN at `/en`), Tailwind v4, shadcn on base-ui v4 (no `asChild`; `render={…}`), vitest (node env, pure `lib/` tests only); API Express 5 + zod contracts.

**Decisions (keep them):**
- Everything in the design is shown; nothing is invented. Achievements (part 5) are not linked yet: the «Ачивки» earn tile and the popover's «Выполняй задания» row are left out until part 5 ships.
- `/shop` is public (guests see prices and stock; buying asks to sign in via `useAuthGuard`). `/shop/profile` is public too (preview); equip needs sign-in.
- Prize purchase asks for «Ник в руме и пожелание по турниру» (optional, ≤ 200 chars) → `details`. Cosmetic purchase is a one-step confirm.
- Ticket progress «До билета $5 ещё N» = cheapest ticket with stock left that costs more than the balance; when the balance covers the cheapest ticket the row says «Хватает на билет $5».
- Points are formatted with `formatNumber` (RU «1 500», EN «1,500»).
- «Океан» icons: 10 SVGs from game-icons.net (CC BY 3.0) saved to `web/public/icons/ocean/`; the catalog page shows the credit line «Иконки «Океана»: game-icons.net, CC BY 3.0».
- Example nicknames in previews: English handles (`pokerfox`).

---

## Working directory and conventions

- Worktree (keep `main` checked out in the main copy): `git -C /Users/aleks/Documents/PokerLife worktree add ../PokerLife-shop2 -b feat/points-shop-2 main` → `$WT=/Users/aleks/Documents/PokerLife-shop2`. Copy `api/.env` and `web/.env.local` from the main copy (never commit them). Symlink `api/node_modules` to the main copy; for `web/` run `npm ci` (Turbopack refuses a symlinked `node_modules`).
- Stage files by name; commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push to `main`.
- Web: `cd $WT/web && npx vitest run <file>`, `npx eslint <paths>`, `npx tsc --noEmit` (delete `web/.next` first if a dev server ran). API: `cd $WT/api && npx vitest run <file>`, `npx tsc --noEmit`; after a contract change `npm run contracts` and commit `web/src/types/contracts.d.ts`.
- **FSD (owner: «помни про ФСД»)** — `web/AGENTS.md` is the rule: layers `shared → entities → features → widgets → app`, a layer imports only layers below; slices of one layer never import each other; import a slice only through its `index.ts`; nothing imports `@/app/**`; legacy `src/components|hooks|lib` is «not yet moved — move a domain in when you touch it» (this plan moves the points balance + check-in and the header chip, Task 4b). New code goes into FSD slices, never into legacy folders (exception: the base-ui primitive `components/ui/popover.tsx`, next to `dialog.tsx`). `npx eslint` enforces the boundaries — it must be clean.
- FSD: import slices through `index.ts`; no imports between slices of one layer; components are `export const X = ({…}: XProps) => …` with a named `type XProps`; a `.tsx` over 200 lines gets split. Legacy `src/components`, `src/hooks`, `src/lib` may be imported from any layer.
- Read `web/node_modules/next/dist/docs/` for anything about routing/metadata you are not sure of (Next 16: `params` is a Promise).
- UI primitives: `Tile` (`@/components/ui/tile`), `pill({ tone, size })` (`@/components/ui/pill`), `Dialog`/`DialogContent`/`DialogTitle`/`DialogDescription` (`@/components/ui/dialog`), `Sheet*`, `SegmentedTabs`, `Chip`; `PAGE`, `FOCUS_RING` from `@/lib/ui`; `cn` from `@/lib/utils`; `Link` from `@/i18n/navigation`; `formatNumber` from `@/lib/format`; tokens: `brand` (= design accent #FF3D8B), `live` (= accent-2 #FFB547), `surface`, `surface-2`, `ink`, `line`; classes `num`, `eyebrow`, `font-display`.

## File structure

**API**
- Modify `api/src/contracts/activity.ts` — `pointsHistoryEntrySchema.shopItem`.
- Modify `api/src/routes/me-activity.ts` (+ test) — fill `shopItem` from the entry key/note.

**Web**
- Modify `web/src/types/api.ts` — re-export `ShopItem, Shop, PrizeBlock, MyShop, BuyBody, BuyResult, EquipBody`.
- Modify `web/src/lib/api.ts` (+ `api.test.ts`) — `ApiError.details`.
- Create `web/src/entities/shop/` — `index.ts`; `lib/shop.ts` (+ test): grouping, featured items, ticket progress, error keys, titles; `api/queries.ts`: `shopQuery`, `useShop`, `useMyShop`, `MY_SHOP_KEY`.
- Create `web/src/entities/cosmetic/` — `index.ts`; `lib/looks.ts` (+ test): look of every cosmetic id; `ui/avatar-frame.tsx`, `ui/styled-nick.tsx`, `ui/ocean-badge.tsx`, `ui/cosmetic-preview.tsx`; `web/public/icons/ocean/*.svg`.
- Create `web/src/entities/points/` — `index.ts`; `api/use-my-points.ts` (`MY_POINTS_KEY`, `useMyPoints`, moved from `src/hooks/use-points.ts`).
- Create `web/src/features/daily-checkin/` — `index.ts`; `model/use-checkin.ts` (`useCheckin`, moved).
- Modify `web/src/hooks/use-points.ts` — keeps only the stakes hooks (predictions domain, untouched), imports `MY_POINTS_KEY` from `@/entities/points`.
- Create `web/src/widgets/points-chip/` — `index.ts`; `ui/points-chip.tsx` (moved from `src/components/predictions/points-chip.tsx`), `ui/points-popover.tsx`; delete the legacy file.
- Create `web/src/features/buy-item/` — `index.ts`; `model/use-buy-item.ts`; `ui/buy-dialog.tsx`, `ui/buy-button.tsx`.
- Create `web/src/features/equip-cosmetic/` — `index.ts`; `model/use-equip.ts`; `ui/equip-button.tsx`.
- Create `web/src/widgets/shop/` — `index.ts`; `ui/shop-view.tsx`, `ui/balance-tile.tsx`, `ui/earn-tiles.tsx`, `ui/shop-tabs.tsx`, `ui/reward-card.tsx`, `ui/profile-card.tsx`, `ui/my-orders.tsx`, `ui/subs-teaser.tsx`.
- Create `web/src/widgets/shop-cosmetics/` — `index.ts`; `ui/cosmetics-catalog.tsx`, `ui/cosmetic-tile.tsx`.
- Create `web/src/app/[locale]/shop/page.tsx`, `web/src/app/[locale]/shop/profile/page.tsx`.
- Create `web/src/components/ui/popover.tsx`; modify `web/src/components/header.tsx`, `web/src/components/mobile-menu.tsx` (import `PointsChip` from `@/widgets/points-chip`).
- Modify `web/src/app/[locale]/predictions/predictions-aside.tsx`.
- Modify `web/src/widgets/points-history/lib/entry-text.ts` (+ test).
- Modify `web/messages/ru.json`, `web/messages/en.json` — namespace `shop`, keys in `me.history`, `predictions`.
- Modify `web/src/lib/sitemap.ts` only if it lists static routes by hand (add `/shop`).

---

### Task 1: API — shop item in the points history

**Files:**
- Modify: `api/src/contracts/activity.ts`, `api/src/routes/me-activity.ts`
- Test: `api/src/routes/me-activity.test.ts`
- Regenerate: `web/src/types/contracts.d.ts`

- [ ] **Step 1: Write the failing test** — in `me-activity.test.ts`, next to the existing `/me/points/history` tests (same `call()` helper and fixtures style; look at how the existing history test scripts `pointsEntry.findMany`), add:

```ts
it("names the shop item of SPEND and shop REFUND entries", async () => {
  const res = await call({
    "pointsEntry.findMany": [
      { id: "e2", delta: 1500, reason: "REFUND", createdAt: new Date("2026-12-13T10:00:00Z"), key: "shop-refund:o1", note: "shop: no tournament", market: null, fromUserId: null, stake: null },
      { id: "e1", delta: -1500, reason: "SPEND", createdAt: new Date("2026-12-12T10:00:00Z"), key: "shop:r1", note: "ticket-5", market: null, fromUserId: null, stake: null },
    ],
    "shopOrder.findMany": [{ id: "o1", itemId: "ticket-5" }],
  }, "/me/points/history");
  const body = pointsHistorySchema.parse(await res.json());
  expect(body.entries.map((e) => e.shopItem)).toEqual([
    { id: "ticket-5", title: "Билет или бэкинг $5", titleEn: "Ticket or backing $5" },
    { id: "ticket-5", title: "Билет или бэкинг $5", titleEn: "Ticket or backing $5" },
  ]);
});
```

Adapt the fixture rows to whatever columns the existing history route selects (read the route first: if it selects `stake: { select: … }` or other relations, mirror the existing test's rows and add `key` and `note`). If the response field is not `entries`, use the existing name.

- [ ] **Step 2: Run it** — `cd $WT/api && npx vitest run src/routes/me-activity.test.ts` → FAIL.

- [ ] **Step 3: Implement**
  - `contracts/activity.ts`, in `pointsHistoryEntrySchema` add:

```ts
  shopItem: z.object({ id: z.string(), title: z.string(), titleEn: z.string() }).nullable()
    .describe("SPEND / shop REFUND: the catalog item bought or refunded"),
```

  - `routes/me-activity.ts`, in `GET /points/history`: add `key: true, note: true` to the entry select; after loading the page, collect refund order ids `key.startsWith("shop-refund:") ? key.slice(12) : null`, load them in one query `prisma.shopOrder.findMany({ where: { id: { in: ids } }, select: { id: true, itemId: true } })` (skip the query when `ids` is empty), and map each entry:

```ts
import { itemById } from "../lib/shop/catalog";

const shopItemOf = (key: string, note: string | null, orderItem: Map<string, string>) => {
  const id = key.startsWith("shop:") ? note : key.startsWith("shop-refund:") ? orderItem.get(key.slice("shop-refund:".length)) ?? null : null;
  const item = id ? itemById(id) : undefined;
  return item ? { id: item.id, title: item.title, titleEn: item.titleEn } : null;
};
```

  Put `shopItem: shopItemOf(e.key, e.note, orderItem)` into each DTO. Don't expose `key`/`note` themselves.
  - Make every other test fixture of the history route still pass: if they lack `key`/`note`, add `key: "checkin:u1:2026-12-12", note: null` (or similar) to those rows.

- [ ] **Step 4: Run** — `npx vitest run src/routes/me-activity.test.ts && npx tsc --noEmit` → PASS; `npm run contracts`.

- [ ] **Step 5: Commit**

```bash
git add api/src/contracts/activity.ts api/src/routes/me-activity.ts api/src/routes/me-activity.test.ts web/src/types/contracts.d.ts
git commit -m "api: история очков называет товар магазина у списания и возврата"
```

---

### Task 2: Web types and `ApiError.details`

**Files:**
- Modify: `web/src/types/api.ts`, `web/src/lib/api.ts`
- Test: `web/src/lib/api.test.ts` (create)

- [ ] **Step 1: Write the failing test** — `web/src/lib/api.test.ts`:

```ts
import { describe, it, expect, vi, afterEach } from "vitest";
import { apiFetchWithError, ApiError } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("apiFetchWithError", () => {
  it("keeps the error code, message and details", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "not_eligible", message: "x", details: { blocks: ["account_too_new"] } }), { status: 403 })));
    const err = await apiFetchWithError("/me/shop/buy").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 403, code: "not_eligible", apiMessage: "x", details: { blocks: ["account_too_new"] } });
  });
  it("has null details when the body has none", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "out_of_stock", message: "y" }), { status: 409 })));
    const err = await apiFetchWithError("/me/shop/buy").catch((e: unknown) => e);
    expect(err).toMatchObject({ code: "out_of_stock", details: null });
  });
});
```

- [ ] **Step 2: Run it** — `cd $WT/web && npx vitest run src/lib/api.test.ts` → FAIL (`details` undefined).

- [ ] **Step 3: Implement**
  - `ApiError`: add a 4th constructor parameter `public details: Record<string, unknown> | null = null`.
  - `apiFetchWithError`: parse `body.details` when it is a plain object (`typeof d === "object" && d !== null && !Array.isArray(d)`) and pass it as the 4th argument.
  - `src/types/api.ts`: add `ShopItem, Shop, PrizeBlock, MyShop, BuyBody, BuyResult, EquipBody` to the `export type { … } from "./contracts"` list.

- [ ] **Step 4: Run** — `npx vitest run src/lib/api.test.ts && npx tsc --noEmit` → PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/api.ts web/src/lib/api.test.ts web/src/types/api.ts
git commit -m "web: ApiError.details и типы магазина"
```

---

### Task 3: Entity `shop` — pure helpers

**Files:**
- Create: `web/src/entities/shop/lib/shop.ts`, `web/src/entities/shop/lib/shop.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect } from "vitest";
import type { ShopItem } from "@/types/api";
import { byCategory, featuredProfile, ticketProgress, buyErrorKey, itemTitle, FEATURED_PROFILE_IDS } from "./shop";
import { ApiError } from "@/lib/api";

const item = (x: Partial<ShopItem>): ShopItem => ({
  id: "x", category: "TOURNEY", title: "T", titleEn: "T-en", price: 100, usd: null, slot: null, rank: null, soon: false, stock: null, left: null, ...x,
});
const t5 = item({ id: "ticket-5", usd: 5, price: 1500, stock: 40, left: 33 });
const t10 = item({ id: "ticket-10", usd: 10, price: 3000, stock: 15, left: 0 });
const t25 = item({ id: "ticket-25", usd: 25, price: 7500, stock: 4, left: 4 });

describe("byCategory", () => {
  it("splits items keeping catalog order", () => {
    const g = byCategory([t5, item({ id: "merch-cap", category: "MERCH" }), item({ id: "frame-neon", category: "PROFILE", slot: "FRAME" })]);
    expect(g.TOURNEY.map((i) => i.id)).toEqual(["ticket-5"]);
    expect(g.MERCH.map((i) => i.id)).toEqual(["merch-cap"]);
    expect(g.PROFILE.map((i) => i.id)).toEqual(["frame-neon"]);
  });
});

describe("featuredProfile", () => {
  it("returns the four design items in order, skipping missing ones", () => {
    const items = FEATURED_PROFILE_IDS.map((id) => item({ id, category: "PROFILE" }));
    expect(featuredProfile(items.slice().reverse()).map((i) => i.id)).toEqual([...FEATURED_PROFILE_IDS]);
    expect(featuredProfile([])).toEqual([]);
  });
});

describe("ticketProgress", () => {
  it("points at the cheapest ticket in stock above the balance", () => {
    expect(ticketProgress([t5, t10, t25], 1240)).toEqual({ kind: "short", usd: 5, missing: 260, percent: 83 });
  });
  it("skips sold-out tickets", () => {
    expect(ticketProgress([t5, t10, t25], 2000)).toEqual({ kind: "enough", usd: 5 });
    expect(ticketProgress([{ ...t5, left: 0 }, t10, t25], 2000)).toEqual({ kind: "short", usd: 25, missing: 5500, percent: 26 });
  });
  it("says enough when the balance covers the cheapest ticket in stock", () => {
    expect(ticketProgress([t5], 1500)).toEqual({ kind: "enough", usd: 5 });
  });
  it("is null when no ticket is in stock", () => {
    expect(ticketProgress([{ ...t5, left: 0 }], 100)).toBeNull();
  });
});

describe("buyErrorKey", () => {
  it("maps API codes to message keys", () => {
    expect(buyErrorKey(new ApiError(409, "out_of_stock"))).toBe("errors.outOfStock");
    expect(buyErrorKey(new ApiError(409, "not_enough_points"))).toBe("errors.notEnoughPoints");
    expect(buyErrorKey(new ApiError(403, "not_eligible", null, { blocks: ["account_too_new"] }))).toBe("errors.accountTooNew");
    expect(buyErrorKey(new ApiError(409, "ladder_order"))).toBe("errors.ladderOrder");
    expect(buyErrorKey(new ApiError(409, "already_owned"))).toBe("errors.alreadyOwned");
    expect(buyErrorKey(new ApiError(403, "banned"))).toBe("errors.banned");
    expect(buyErrorKey(new Error("net"))).toBe("errors.generic");
  });
});

describe("itemTitle", () => {
  it("picks the title by locale", () => {
    expect(itemTitle(t5, "ru")).toBe("T");
    expect(itemTitle(t5, "en")).toBe("T-en");
  });
});
```

- [ ] **Step 2: Run it** → FAIL (module not found).

- [ ] **Step 3: Implement** — `lib/shop.ts`:

```ts
// web/src/entities/shop/lib/shop.ts — pure helpers for the points shop (catalog from GET /shop).
import type { ShopItem } from "@/types/api";
import { ApiError } from "@/lib/api";

export type ShopCategory = ShopItem["category"];

export const byCategory = (items: readonly ShopItem[]): Record<ShopCategory, ShopItem[]> => ({
  TOURNEY: items.filter((i) => i.category === "TOURNEY"),
  MERCH: items.filter((i) => i.category === "MERCH"),
  PROFILE: items.filter((i) => i.category === "PROFILE"),
});

/** The four profile items the shop page shows (design arHZBVq5K_); the rest is on /shop/profile. */
export const FEATURED_PROFILE_IDS = ["frame-neon", "frame-spade", "ocean-shrimp", "nick-pink"] as const;

export const featuredProfile = (items: readonly ShopItem[]): ShopItem[] =>
  FEATURED_PROFILE_IDS.map((id) => items.find((i) => i.id === id)).filter((i): i is ShopItem => !!i);

export type TicketProgress =
  | { kind: "short"; usd: number; missing: number; percent: number }
  | { kind: "enough"; usd: number };

/** «До билета $5 ещё N»: the cheapest ticket with stock left. Null when every ticket is sold out. */
export function ticketProgress(items: readonly ShopItem[], balance: number): TicketProgress | null {
  const inStock = items.filter((i) => i.category === "TOURNEY" && !i.soon && (i.left ?? 0) > 0).sort((a, b) => a.price - b.price);
  if (!inStock.length) return null;
  if (balance >= inStock[0].price) return { kind: "enough", usd: inStock[0].usd ?? 0 };
  const next = inStock[0];
  return { kind: "short", usd: next.usd ?? 0, missing: next.price - balance, percent: Math.floor((balance / next.price) * 100) };
}

const ERRORS: Record<string, string> = {
  out_of_stock: "errors.outOfStock",
  not_enough_points: "errors.notEnoughPoints",
  ladder_order: "errors.ladderOrder",
  already_owned: "errors.alreadyOwned",
  not_available: "errors.notAvailable",
  banned: "errors.banned",
};

/** Message key in the `shop` namespace for a failed purchase. */
export function buyErrorKey(e: unknown): string {
  if (!(e instanceof ApiError) || !e.code) return "errors.generic";
  if (e.code === "not_eligible") {
    const blocks = (e.details?.blocks as unknown[] | undefined) ?? [];
    return blocks.includes("account_too_new") ? "errors.accountTooNew" : "errors.generic";
  }
  return ERRORS[e.code] ?? "errors.generic";
}

export const itemTitle = (i: Pick<ShopItem, "title" | "titleEn">, locale: string): string => (locale === "en" ? i.titleEn : i.title);
```

- [ ] **Step 4: Run** → PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/entities/shop/lib
git commit -m "web: entities/shop — группировка, прогресс до билета, ошибки покупки"
```

---

### Task 4: Entity `shop` — queries

**Files:**
- Create: `web/src/entities/shop/api/queries.ts`, `web/src/entities/shop/index.ts`

- [ ] **Step 1: Implement** (no unit test: these are thin TanStack wrappers, checked by tsc and by the page in Task 13):

```ts
// web/src/entities/shop/api/queries.ts — GET /shop (public) and GET /me/shop.
import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiFetch, apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyShop, Shop } from "@/types/api";

export const SHOP_KEY = ["shop"] as const;
export const MY_SHOP_KEY = ["me", "shop"] as const;

export const shopQuery = (init?: RequestInit) =>
  queryOptions({ queryKey: SHOP_KEY, queryFn: () => apiFetch<Shop>("/shop", init), staleTime: 60_000 });

export const useShop = () => useQuery(shopQuery());

export const useMyShop = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_SHOP_KEY,
    queryFn: () => apiFetchWithError<MyShop>("/me/shop", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 30_000,
  });
};
```

`index.ts`:

```ts
export { SHOP_KEY, MY_SHOP_KEY, shopQuery, useShop, useMyShop } from "./api/queries";
export { byCategory, featuredProfile, ticketProgress, buyErrorKey, itemTitle, FEATURED_PROFILE_IDS } from "./lib/shop";
export type { ShopCategory, TicketProgress } from "./lib/shop";
```

- [ ] **Step 2: Check** — `npx tsc --noEmit && npx eslint src/entities/shop` → clean.

- [ ] **Step 3: Commit**

```bash
git add web/src/entities/shop/api web/src/entities/shop/index.ts
git commit -m "web: entities/shop — запросы каталога и моих покупок"
```

---

### Task 4b: Move points balance and check-in into FSD

`AGENTS.md`: legacy code moves into FSD when touched. The shop touches the balance (buy updates it) and the header chip (popover), so move them now. Pure move — no behaviour change.

**Files:**
- Create: `web/src/entities/points/index.ts`, `web/src/entities/points/api/use-my-points.ts`
- Create: `web/src/features/daily-checkin/index.ts`, `web/src/features/daily-checkin/model/use-checkin.ts`
- Modify: `web/src/hooks/use-points.ts` and every importer of `MY_POINTS_KEY` / `useMyPoints` / `useCheckin` (today: `app/[locale]/predictions/{predictions-aside,predictions-view,leaderboard/leaderboard-view,[slug]/market-view}.tsx`, `components/predictions/{points-chip,stake-panel}.tsx`, `widgets/my-predictions/ui/stat-tiles.tsx`, `components/mobile-menu.tsx`, `components/header.tsx` — re-check with grep)

- [ ] **Step 1:** `entities/points/api/use-my-points.ts` — move `MY_POINTS_KEY` and `useMyPoints` verbatim from `src/hooks/use-points.ts`, as arrow functions (`export const useMyPoints = () => { … }`), token from `useAccessToken()` (`@/shared/api`) instead of the file's private `useToken()`. `index.ts`: `export { MY_POINTS_KEY, useMyPoints } from "./api/use-my-points";`
- [ ] **Step 2:** `features/daily-checkin/model/use-checkin.ts` — move `useCheckin` verbatim (same `onSuccess` cache update), importing `MY_POINTS_KEY` from `@/entities/points`. `index.ts`: `export { useCheckin } from "./model/use-checkin";`
- [ ] **Step 3:** `src/hooks/use-points.ts` keeps `useMyStakes` and `usePlaceStake` only; it imports `MY_POINTS_KEY` from `@/entities/points`. Update every importer (`grep -rn "useMyPoints\|useCheckin\|MY_POINTS_KEY" src`). `widgets/my-predictions` may import `@/entities/points` (lower layer). No re-exports from the legacy file.
- [ ] **Step 4: Check** — `npx tsc --noEmit && npx eslint && npx vitest run` → clean (no behaviour change, all tests still pass).
- [ ] **Step 5: Commit**

```bash
git add -A web/src/entities/points web/src/features/daily-checkin web/src/hooks/use-points.ts  # plus each updated importer, by name
git commit -m "web: баланс очков и чек-ин переехали в FSD (entities/points, features/daily-checkin)"
```

---

### Task 5: Entity `cosmetic` — looks of the 34 items

How each item looks is data (`lib/looks.ts`), drawn by three small components. Part 3 reuses them on avatars and nicknames across the site. Reference: Doop frame `vSeHaMmtJP` (numbers 1–34).

**Files:**
- Create: `web/src/entities/cosmetic/lib/looks.ts`, `web/src/entities/cosmetic/lib/looks.test.ts`
- Create: `web/src/entities/cosmetic/ui/avatar-frame.tsx`, `ui/styled-nick.tsx`, `ui/ocean-badge.tsx`, `ui/cosmetic-preview.tsx`, `web/src/entities/cosmetic/index.ts`
- Create: `web/public/icons/ocean/{shrimp,tropical-fish,crab,sea-star,jellyfish,turtle,octopus,dolphin,sperm-whale,shark-fin}.svg`
- Modify: `web/src/app/globals.css` (three keyframes)

- [ ] **Step 1: Write the failing test** — `looks.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { FRAME_LOOKS, NICK_LOOKS, OCEAN_LOOKS, lookKind } from "./looks";

const FRAMES = ["frame-felt", "frame-bronze", "frame-silver", "frame-gold", "frame-champion", "frame-neon", "frame-chip", "frame-chip-color",
  "frame-hex", "frame-hex-gold", "frame-hud", "frame-scan", "frame-spade", "frame-heart", "frame-club", "frame-diamond"];
const NICKS = ["nick-pink", "nick-amber", "nick-mint", "nick-ice", "nick-sunset", "nick-felt", "nick-gold", "nick-caps"];
const OCEAN = ["ocean-shrimp", "ocean-fish", "ocean-crab", "ocean-starfish", "ocean-jellyfish", "ocean-turtle", "ocean-octopus", "ocean-dolphin", "ocean-whale", "ocean-shark"];

describe("looks", () => {
  it("covers every catalog cosmetic (API lib/shop/catalog.ts)", () => {
    expect(Object.keys(FRAME_LOOKS)).toEqual(FRAMES);
    expect(Object.keys(NICK_LOOKS)).toEqual(NICKS);
    expect(Object.keys(OCEAN_LOOKS)).toEqual(OCEAN);
  });
  it("ocean ranks run 1..10 with octagons from rank 5", () => {
    expect(OCEAN.map((id) => OCEAN_LOOKS[id].rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(OCEAN.map((id) => OCEAN_LOOKS[id].shape)).toEqual(["hex", "hex", "hex", "hex", "oct", "oct", "oct", "oct", "oct", "oct"]);
  });
  it("tells the kind by id", () => {
    expect(lookKind("frame-neon")).toBe("FRAME");
    expect(lookKind("nick-caps")).toBe("NICK");
    expect(lookKind("ocean-shark")).toBe("BADGE");
    expect(lookKind("ticket-5")).toBeNull();
  });
});
```

- [ ] **Step 2: Run it** → FAIL.

- [ ] **Step 3: Implement `looks.ts`** — values copied from the design:

```ts
// web/src/entities/cosmetic/lib/looks.ts — how every profile cosmetic looks (design vSeHaMmtJP). Ids = API lib/shop/catalog.ts.
export type Suit = "spade" | "heart" | "club" | "diamond";

export type FrameLook =
  | { kind: "ring"; background: string; padding?: number; glow?: string; notches?: number; notchColor?: string; sweep?: boolean; dashed?: string }
  | { kind: "chip"; color: string }
  | { kind: "hex"; background: string }
  | { kind: "hud" }
  | { kind: "scan" }
  | { kind: "suit"; suit: Suit; color: string };

const metal = (dark: string, light: string, shine: string) => `conic-gradient(from 30deg, ${dark}, ${light}, ${dark}, ${shine}, ${dark})`;
const BRONZE = metal("#6B4426", "#D9A06B", "#E8B98A");
const SILVER = metal("#6E7884", "#E8EDF2", "#F7F9FB");
const GOLD = metal("#8A6A2A", "#F5DFA0", "#FFF1B8");

export const FRAME_LOOKS: Record<string, FrameLook> = {
  "frame-felt": { kind: "ring", background: "#1F6B45", dashed: "#7FD3A3" },
  "frame-bronze": { kind: "ring", background: BRONZE, notches: 1, notchColor: "#D9A06B" },
  "frame-silver": { kind: "ring", background: SILVER, notches: 2, notchColor: "#E8EDF2" },
  "frame-gold": { kind: "ring", background: GOLD, notches: 3, notchColor: "#F7D774" },
  "frame-champion": { kind: "ring", background: "#2B2638", notches: 4, notchColor: "#F7D774", sweep: true },
  "frame-neon": { kind: "ring", background: "var(--accent-brand)", padding: 3, glow: "0 0 14px color-mix(in srgb, var(--accent-brand) 55%, transparent)" },
  "frame-chip": { kind: "chip", color: "var(--color-ink, #F4F1FA)" },
  "frame-chip-color": { kind: "chip", color: "var(--accent-brand)" },
  "frame-hex": { kind: "hex", background: "var(--accent-brand)" },
  "frame-hex-gold": { kind: "hex", background: GOLD },
  "frame-hud": { kind: "hud" },
  "frame-scan": { kind: "scan" },
  "frame-spade": { kind: "suit", suit: "spade", color: "#F4F1FA" },
  "frame-heart": { kind: "suit", suit: "heart", color: "#FF3D8B" },
  "frame-club": { kind: "suit", suit: "club", color: "#3DDC97" },
  "frame-diamond": { kind: "suit", suit: "diamond", color: "#FFB547" },
};

export type NickLook = { color?: string; gradient?: string; shine?: boolean; caps?: boolean; glow?: string };

export const NICK_LOOKS: Record<string, NickLook> = {
  "nick-pink": { color: "#FF3D8B", glow: "0 0 12px #FF3D8B99" },
  "nick-amber": { color: "#FFB547" },
  "nick-mint": { color: "#3DDC97" },
  "nick-ice": { color: "#7CC8FF" },
  "nick-sunset": { gradient: "linear-gradient(90deg, #FF3D8B, #FFB547)" },
  "nick-felt": { gradient: "linear-gradient(90deg, #3DDC97, #F7D774)" },
  "nick-gold": { gradient: "linear-gradient(90deg, #B8862B, #FFF1B8, #B8862B, #FFF1B8)", shine: true },
  "nick-caps": { caps: true },
};

export type OceanLook = { rank: number; icon: string; shape: "hex" | "oct"; border: string; iconColor: string; glow: string | null; shine: boolean };

const o = (rank: number, icon: string, border: string, iconColor: string, glow: string | null = null, shine = false): OceanLook =>
  ({ rank, icon, shape: rank >= 5 ? "oct" : "hex", border, iconColor, glow, shine });

export const OCEAN_LOOKS: Record<string, OceanLook> = {
  "ocean-shrimp": o(1, "shrimp", "#5B5670", "#C9C3D6"),
  "ocean-fish": o(2, "tropical-fish", BRONZE, "#E8B98A"),
  "ocean-crab": o(3, "crab", SILVER, "#F7F9FB"),
  "ocean-starfish": o(4, "sea-star", GOLD, "#F5DFA0"),
  "ocean-jellyfish": o(5, "jellyfish", "#3DDC97", "#7FF0BE", "#3DDC97"),
  "ocean-turtle": o(6, "turtle", "#5FB4FF", "#A8D8FF", "#5FB4FF"),
  "ocean-octopus": o(7, "octopus", "#A675FF", "#CDB0FF", "#A675FF", true),
  "ocean-dolphin": o(8, "dolphin", "conic-gradient(#5FB4FF, #A675FF, #5FB4FF)", "#D6E4FF", "#7C9BFF", true),
  "ocean-whale": o(9, "sperm-whale", "conic-gradient(from 30deg, #8A6A2A, #FFF1B8, #5FB4FF, #FFF1B8, #8A6A2A)", "#FFF1B8", "#FFE08A", true),
  "ocean-shark": o(10, "shark-fin", "conic-gradient(#FF3D8B, #FFB547, #FF3D8B)", "#FFFFFF", "#FF3D8B", true),
};

export const lookKind = (id: string): "FRAME" | "NICK" | "BADGE" | null =>
  id in FRAME_LOOKS ? "FRAME" : id in NICK_LOOKS ? "NICK" : id in OCEAN_LOOKS ? "BADGE" : null;
```

- [ ] **Step 4: Run** → PASS. Commit:

```bash
git add web/src/entities/cosmetic/lib
git commit -m "web: entities/cosmetic — внешний вид 34 косметик"
```

- [ ] **Step 5: Ocean icons** — download the 10 icons as plain SVG (they use `fill="currentColor"`) into `web/public/icons/ocean/`:

```bash
cd $WT/web/public && mkdir -p icons/ocean && for n in shrimp tropical-fish crab sea-star jellyfish turtle octopus dolphin sperm-whale shark-fin; do
  curl -fsS "https://api.iconify.design/game-icons/$n.svg" -o "icons/ocean/$n.svg"; done && ls icons/ocean | wc -l   # → 10
```

Open one file and check it is an `<svg … viewBox="0 0 512 512">` with `fill="currentColor"`. Add `web/public/icons/ocean/LICENSE.md`: «Icons by Lorc, Delapouite and others, game-icons.net — CC BY 3.0 (https://creativecommons.org/licenses/by/3.0/). Fetched via api.iconify.design/game-icons.»

The badges render the icon as a CSS mask (`mask: url(/icons/ocean/<icon>.svg) center / 58% no-repeat; background: <iconColor>`), so `currentColor` doesn't matter.

- [ ] **Step 6: Keyframes** — in `web/src/app/globals.css` add (next to the other `@keyframes`, outside `@theme`):

```css
@keyframes cosmetic-spin { to { transform: rotate(360deg); } }
@keyframes cosmetic-shine { from { background-position: 0% 50%; } to { background-position: 200% 50%; } }
@media (prefers-reduced-motion: reduce) { .cosmetic-anim { animation: none !important; } }
```

- [ ] **Step 7: Components.** All are presentational, no hooks besides none; sizes via a `size` prop in px.

`ui/avatar-frame.tsx` (≤ 200 lines; split `suit-mark.tsx` out if needed):

```tsx
// web/src/entities/cosmetic/ui/avatar-frame.tsx — an avatar wearing a frame (or none). Design vSeHaMmtJP 1–16.
import type { CSSProperties, ReactNode } from "react";
import { Club, Diamond, Heart, Spade } from "lucide-react";
import { cn } from "@/lib/utils";
import { FRAME_LOOKS, type Suit } from "../lib/looks";

const HEX = "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)";
const SUIT_ICON: Record<Suit, typeof Spade> = { spade: Spade, heart: Heart, club: Club, diamond: Diamond };

export type AvatarFrameProps = { frameId: string | null; size: number; children: ReactNode; className?: string };

export const AvatarFrame = ({ frameId, size, children, className }: AvatarFrameProps) => {
  const look = frameId ? FRAME_LOOKS[frameId] : undefined;
  const box: CSSProperties = { width: size, height: size };
  if (!look) return <div className={cn("relative shrink-0 overflow-hidden rounded-full", className)} style={box}>{children}</div>;

  if (look.kind === "hex") {
    return (
      <div className={cn("relative grid shrink-0 place-items-center", className)} style={{ ...box, clipPath: HEX, background: look.background }}>
        <div className="overflow-hidden" style={{ width: size - 8, height: size - 8, clipPath: HEX }}>{children}</div>
      </div>
    );
  }
  if (look.kind === "hud") {
    const c = Math.round(size * 0.17);
    const corner = "absolute border-2 border-brand";
    return (
      <div className={cn("relative grid shrink-0 place-items-center", className)} style={box}>
        <div className="overflow-hidden rounded-xl" style={{ width: size * 0.76, height: size * 0.76 }}>{children}</div>
        <i className={cn(corner, "top-0 left-0 border-r-0 border-b-0")} style={{ width: c, height: c }} />
        <i className={cn(corner, "top-0 right-0 border-b-0 border-l-0")} style={{ width: c, height: c }} />
        <i className={cn(corner, "bottom-0 left-0 border-t-0 border-r-0")} style={{ width: c, height: c }} />
        <i className={cn(corner, "right-0 bottom-0 border-t-0 border-l-0")} style={{ width: c, height: c }} />
      </div>
    );
  }

  const ring: CSSProperties = { ...box, padding: look.kind === "ring" ? look.padding ?? 4 : look.kind === "suit" ? 3 : 4 };
  if (look.kind === "ring") {
    ring.background = look.background;
    if (look.glow) ring.boxShadow = look.glow;
    if (look.dashed) { ring.outline = `1px dashed ${look.dashed}`; ring.outlineOffset = -3; }
  }
  if (look.kind === "chip") ring.background = `repeating-conic-gradient(${look.color} 0 14deg, transparent 14deg 22.5deg)`;
  if (look.kind === "scan") ring.background = "color-mix(in srgb, var(--color-ink, #F4F1FA) 10%, transparent)";
  if (look.kind === "suit") ring.background = look.color;
  const Mark = look.kind === "suit" ? SUIT_ICON[look.suit] : null;

  return (
    <div className={cn("relative shrink-0 rounded-full", className)} style={ring}>
      {look.kind === "ring" && look.sweep && (
        <span aria-hidden className="cosmetic-anim absolute inset-0 rounded-full" style={{ background: "conic-gradient(from 0deg, #2B2638 0 300deg, #F7D774 340deg, #2B2638 360deg)", animation: "cosmetic-spin 3.5s linear infinite" }} />
      )}
      {look.kind === "scan" && (
        <span aria-hidden className="cosmetic-anim absolute inset-0 rounded-full border-[3px] border-transparent" style={{ borderTopColor: "var(--accent-brand)", borderRightColor: "color-mix(in srgb, var(--accent-brand) 40%, transparent)", animation: "cosmetic-spin 1.8s linear infinite" }} />
      )}
      <div className="relative z-[1] size-full overflow-hidden rounded-full border-2 border-surface-2">{children}</div>
      {look.kind === "ring" && look.notches ? (
        <span aria-hidden className="absolute -top-[3px] left-1/2 z-[2] flex -translate-x-1/2 gap-[3px]">
          {Array.from({ length: look.notches }, (_, i) => <i key={i} className="block h-[9px] w-1 rounded-[1px] shadow-[0_0_0_2px_var(--surface-2)]" style={{ background: look.notchColor }} />)}
        </span>
      ) : null}
      {Mark && look.kind === "suit" && (
        <span aria-hidden className="absolute right-[-2px] bottom-[2px] z-[2] grid place-items-center rounded-full border-2 border-surface-2" style={{ width: size * 0.29, height: size * 0.29, background: look.color }}>
          <Mark className="fill-ground text-ground" style={{ width: size * 0.15, height: size * 0.15 }} />
        </span>
      )}
    </div>
  );
};
```

(Check that `--surface-2` / `--accent-brand` are the real CSS variable names in `globals.css`; use the names found there.)

`ui/styled-nick.tsx`:

```tsx
// web/src/entities/cosmetic/ui/styled-nick.tsx — a nickname in its bought style (design vSeHaMmtJP 17–24).
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { NICK_LOOKS } from "../lib/looks";

export type StyledNickProps = { styleId: string | null; children: string; className?: string };

export const StyledNick = ({ styleId, children, className }: StyledNickProps) => {
  const look = styleId ? NICK_LOOKS[styleId] : undefined;
  if (!look) return <span className={className}>{children}</span>;
  const s: CSSProperties = {};
  if (look.color) s.color = look.color;
  if (look.glow) s.textShadow = look.glow;
  if (look.gradient) Object.assign(s, { background: look.gradient, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" });
  if (look.shine) Object.assign(s, { backgroundSize: "200% 100%", animation: "cosmetic-shine 3s linear infinite" });
  return <span className={cn(look.caps && "uppercase tracking-[0.12em]", look.shine && "cosmetic-anim", className)} style={s}>{children}</span>;
};
```

`ui/ocean-badge.tsx`:

```tsx
// web/src/entities/cosmetic/ui/ocean-badge.tsx — a «Океан» rank emblem (design vSeHaMmtJP 25–34). size = outer px.
import { cn } from "@/lib/utils";
import { OCEAN_LOOKS } from "../lib/looks";

const HEX = "polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%)";
const OCT = "polygon(29% 0,71% 0,100% 29%,100% 71%,71% 100%,29% 100%,0 71%,0 29%)";

export type OceanBadgeProps = { badgeId: string; size: number; pips?: boolean; className?: string; label?: string };

export const OceanBadge = ({ badgeId, size, pips = false, className, label }: OceanBadgeProps) => {
  const look = OCEAN_LOOKS[badgeId];
  if (!look) return null;
  const clip = look.shape === "oct" ? OCT : HEX;
  const inset = size >= 40 ? 3 : 1.5;
  return (
    <span className={cn("inline-flex flex-col items-center", className)} role="img" aria-label={label}>
      <span className="relative block" style={{ width: size, height: size, filter: look.glow ? `drop-shadow(0 0 ${size >= 40 ? 12 : 4}px ${look.glow}99)` : undefined }}>
        <span className="absolute inset-0 overflow-hidden" style={{ clipPath: clip, background: look.border }}>
          {look.shine && <span aria-hidden className="cosmetic-anim absolute -inset-[40%]" style={{ background: "conic-gradient(transparent 0 290deg, #FFFFFFcc 340deg, transparent 360deg)", animation: "cosmetic-spin 3s linear infinite" }} />}
        </span>
        <span className="absolute grid place-items-center" style={{ inset, clipPath: clip, background: "radial-gradient(circle at 50% 35%, #2a2635, #110F18 75%)" }}>
          <span aria-hidden className="block size-[58%]" style={{ background: look.iconColor, mask: `url(/icons/ocean/${look.icon}.svg) center / contain no-repeat`, WebkitMask: `url(/icons/ocean/${look.icon}.svg) center / contain no-repeat` }} />
        </span>
      </span>
      {pips && (
        <span aria-hidden className="mt-2 flex gap-[3px]">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} className="block size-[5px] rounded-[1px]" style={i < look.rank ? { background: look.glow ?? look.iconColor, boxShadow: `0 0 6px ${look.glow ?? look.iconColor}` } : { background: "color-mix(in srgb, currentColor 18%, transparent)" }} />
          ))}
        </span>
      )}
    </span>
  );
};
```

`ui/cosmetic-preview.tsx` — the picture on a shop card / catalog tile for any cosmetic id:

```tsx
// web/src/entities/cosmetic/ui/cosmetic-preview.tsx — preview of any cosmetic id on a card (avatar in a frame, nick, badge).
import { AvatarFrame } from "./avatar-frame";
import { StyledNick } from "./styled-nick";
import { OceanBadge } from "./ocean-badge";
import { lookKind } from "../lib/looks";

export type CosmeticPreviewProps = { id: string; avatarUrl: string | null; nickname: string; size?: "card" | "tile" };

export const CosmeticPreview = ({ id, avatarUrl, nickname, size = "card" }: CosmeticPreviewProps) => {
  const kind = lookKind(id);
  const px = size === "card" ? 84 : 72;
  if (kind === "FRAME") {
    return (
      <AvatarFrame frameId={id} size={px}>
        {avatarUrl ? <img src={avatarUrl} alt="" className="size-full object-cover" /> : <span className="grid size-full place-items-center bg-surface-2 font-display text-xl">{nickname.slice(0, 1).toUpperCase()}</span>}
      </AvatarFrame>
    );
  }
  if (kind === "NICK") return <StyledNick styleId={id} className="font-display text-[22px] font-bold tracking-[-0.02em]">{nickname}</StyledNick>;
  if (kind === "BADGE") return <OceanBadge badgeId={id} size={size === "card" ? 64 : 56} pips={size === "tile"} />;
  return null;
};
```

(`<img>` is fine here: avatars come from our CDN / Google, like other avatars in the app — check how existing avatars are drawn, e.g. `src/components/ui/avatar.tsx`, and use that component instead of a raw `<img>` if it fits; ESLint may require `next/image` — follow whatever the existing avatar code does.)

`index.ts`:

```ts
export { AvatarFrame } from "./ui/avatar-frame";
export { StyledNick } from "./ui/styled-nick";
export { OceanBadge } from "./ui/ocean-badge";
export { CosmeticPreview } from "./ui/cosmetic-preview";
export { FRAME_LOOKS, NICK_LOOKS, OCEAN_LOOKS, lookKind } from "./lib/looks";
```

- [ ] **Step 8: Check** — `npx tsc --noEmit && npx eslint src/entities/cosmetic && npx vitest run src/entities` → clean.

- [ ] **Step 9: Commit**

```bash
git add web/src/entities/cosmetic web/public/icons/ocean web/src/app/globals.css
git commit -m "web: entities/cosmetic — рамки, стили ника и значки «Океана»"
```

---

### Task 6: Messages

**Files:** `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1:** Add a top-level namespace `shop` to both files (keep the JSON valid; keys identical in both):

```json
"shop": {
  "eyebrow": "Очки PokerLife · бесплатные, без денег",
  "title": "Магазин",
  "lead": "Очки начисляются за то, что ты и так делаешь на сайте. Меняй их на билеты в турниры, мерч PokerLife и украшения профиля. Новые награды будут появляться.",
  "balance": "Твой баланс",
  "toTicket": "До билета ${usd}",
  "toTicketLeft": "ещё {n}",
  "enoughForTicket": "Хватает на билет ${usd}",
  "earn": { "title": "Как заработать", "note": "Очки нельзя купить — только заработать",
    "daily": "Каждый день", "dailySub": "«Забрать» в шапке",
    "predict": "Угадай исход", "predictSub": "Победители делят пул", "pool": "пул",
    "quiz": "Квиз", "quizSub": "«Кто выиграл?»",
    "invite": "Позови друга", "inviteSub": "С его заработка" },
  "tabs": { "all": "Все", "tourney": "Турниры", "merch": "Мерч", "profile": "Профиль", "subs": "Подписки", "soon": "скоро" },
  "myOrders": "Мои заказы",
  "sections": {
    "tourney": "Турниры", "tourneyNote": "Оплачиваем бай-ин турнира из списка недели — выигрыш целиком твой",
    "merch": "Мерч", "merchNote": "Готовим первую партию — цены уже известны, можно копить",
    "profile": "Профиль", "profileNote": "Видно всем — в комментариях, рейтинге и на твоей странице", "profileAll": "Все {n} →"
  },
  "card": { "left": "Осталось {left} из {stock}", "soldOut": "Закончились в этом месяце", "tourneySub": "Турнир из списка недели",
    "buy": "Обменять", "missing": "Ещё {n}", "soon": "Скоро", "owned": "Куплено", "equipped": "Надето",
    "equip": "Надеть", "unequip": "Снять", "needsPrev": "Сначала «{prev}»" },
  "kinds": { "FRAME": "Рамка", "NICK": "Ник", "BADGE": "Значок у ника" },
  "subs": { "title": "Скоро: подписки на покерные сервисы", "text": "Месяц солвера, трекера или школы за очки. Магазин будет расти — копи заранее." },
  "rules": "Очки нельзя купить или вывести в деньги. Призов в месяц — ограниченное число, остаток виден на карточке; новые появляются 1-го числа. Обменять приз можно, если аккаунту больше 30 дней. Билеты и бэкинг выдаём в течение 3 дней после обмена.",
  "buy": {
    "title": "Обменять на «{item}»", "price": "Цена", "after": "Останется", "details": "Ник в руме и пожелание по турниру",
    "detailsHint": "Мы напишем в Telegram или на почту, когда выдадим", "confirm": "Обменять за {price}", "cancel": "Отмена",
    "doneOrder": "Заказ принят. Выдадим в течение 3 дней — он появится в «Моих заказах».", "doneCosmetic": "Готово! Надень в каталоге профиля.",
    "close": "Закрыть"
  },
  "orders": { "title": "Мои заказы", "empty": "Заказов пока нет", "NEW": "В работе", "DONE": "Выдан", "CANCELLED": "Отменён, очки вернули" },
  "errors": {
    "outOfStock": "Этот приз закончился в этом месяце", "notEnoughPoints": "Не хватает очков", "accountTooNew": "Призы доступны аккаунтам старше 30 дней",
    "ladderOrder": "Значки «Океана» берутся по порядку", "alreadyOwned": "Уже куплено", "notAvailable": "Пока недоступно",
    "banned": "Аккаунт заблокирован", "generic": "Не получилось. Попробуй ещё раз"
  },
  "catalog": { "title": "Награды профиля", "lead": "Всё здесь покупается за очки и меняет только внешний вид.", "back": "← Магазин",
    "frames": "Рамки аватара", "nicks": "Цвет ника", "nicksNote": "в комментариях, рейтинге и ленте",
    "ocean": "Значок у ника — «Океан»", "oceanNote": "каждый следующий дороже, покупка только по порядку",
    "credit": "Иконки «Океана»: game-icons.net, CC BY 3.0" },
  "popover": { "earn": "Заработать", "spend": "Потратить", "dailyDone": "Бонус дня забран", "tickets": "Билеты в турниры", "cosmetics": "Рамки и значки",
    "from": "от {n}", "toShop": "В магазин", "history": "История очков" }
}
```

  English (`en.json`), same keys: «PokerLife points · free, no money», «Shop», «You earn points for what you already do on the site. Trade them for tournament tickets, PokerLife merch and profile looks. New rewards are coming.», «Your balance», «To a ${usd} ticket», «{n} to go», «Enough for a ${usd} ticket», earn: «How to earn» / «Points can't be bought — only earned» / «Every day» / «“Claim” in the header» / «Call the result» / «Winners split the pool» / «pool» / «Quiz» / «“Who won?”» / «Invite a friend» / «From what they earn»; tabs «All / Tournaments / Merch / Profile / Subscriptions / soon»; «My orders»; sections: «Tournaments» / «We pay the buy-in of a tournament from the weekly list — the win is all yours» / «Merch» / «First batch in the works — prices are set, start saving» / «Profile» / «Everyone sees it — in comments, the leaderboard and on your page» / «All {n} →»; card: «{left} of {stock} left» / «Gone this month» / «A tournament from the weekly list» / «Redeem» / «{n} to go» / «Soon» / «Owned» / «Equipped» / «Equip» / «Take off» / «“{prev}” first»; kinds «Frame / Nick / Nick badge»; subs «Soon: subscriptions to poker services» / «A month of a solver, tracker or school for points. The shop will grow — save up.»; rules «Points can't be bought or cashed out. Prizes per month are limited, what's left is on the card; new ones arrive on the 1st. Prizes need an account older than 30 days. Tickets and backing are issued within 3 days.»; buy: «Redeem for “{item}”» / «Price» / «Left after» / «Room nickname and tournament wish» / «We'll message you in Telegram or by e-mail when it's issued» / «Redeem for {price}» / «Cancel» / «Order placed. We'll issue it within 3 days — see “My orders”.» / «Done! Equip it in the profile catalog.» / «Close»; orders «My orders» / «No orders yet» / «In progress» / «Issued» / «Cancelled, points returned»; errors «This prize is gone this month» / «Not enough points» / «Prizes need an account older than 30 days» / «“Ocean” badges go in order» / «Already owned» / «Not available yet» / «Account blocked» / «Something went wrong. Try again»; catalog «Profile rewards» / «Everything here costs points and only changes the look.» / «← Shop» / «Avatar frames» / «Nick colour» / «in comments, the leaderboard and the feed» / «Nick badge — “Ocean”» / «each next one costs more, bought in order» / «“Ocean” icons: game-icons.net, CC BY 3.0»; popover «Earn / Spend / Daily bonus claimed / Tournament tickets / Frames and badges / from {n} / To the shop / Points history».

  Note on `${usd}`: ICU treats `$` literally and `{usd}` as the argument → «До билета $5».

- [ ] **Step 2:** `me.history`: add `"shopSpend": "Обмен: {item}"`, `"shopRefund": "Возврат: {item}"` (EN «Redeemed: {item}», «Refund: {item}»). `predictions`: add `"spendOn": "На что потратить"`, `"spendOnSub": "Билеты в турниры, рамки, значки"` (EN «What to spend on», «Tournament tickets, frames, badges»).

- [ ] **Step 3: Check** — `node -e "JSON.parse(require('fs').readFileSync('messages/ru.json'));JSON.parse(require('fs').readFileSync('messages/en.json'))" && npx vitest run` → OK (if a test compares RU/EN key sets, it must pass).

- [ ] **Step 4: Commit**

```bash
git add web/messages/ru.json web/messages/en.json
git commit -m "web: тексты магазина очков (RU/EN)"
```

---

### Task 7: Points history names the shop item

**Files:** `web/src/widgets/points-history/lib/entry-text.ts`, `entry-text.test.ts`

- [ ] **Step 1: Failing test** — in `entry-text.test.ts`, the `e()` helper gets `shopItem: null` in its defaults, then:

```ts
it("names the shop item", () => {
  const item = { id: "ticket-5", title: "Билет или бэкинг $5", titleEn: "Ticket or backing $5" };
  expect(entryText(e({ reason: "SPEND", delta: -1500, shopItem: item }), "ru").title).toEqual(["shopSpend", { item: "Билет или бэкинг $5" }]);
  expect(entryText(e({ reason: "REFUND", delta: 1500, shopItem: item }), "en").title).toEqual(["shopRefund", { item: "Ticket or backing $5" }]);
  expect(entryText(e({ reason: "SPEND" }), "ru").title).toEqual(["spend"]);
});
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** in `entryText`, before the existing `SPEND`/`REFUND` branches: `if (e.shopItem && (e.reason === "SPEND" || e.reason === "REFUND")) return { title: [e.reason === "SPEND" ? "shopSpend" : "shopRefund", { item: locale === "en" ? e.shopItem.titleEn : e.shopItem.title }], sub: null };` — match the existing `EntryText` shape exactly (read the file). **Step 4:** run → PASS.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/points-history/lib
git commit -m "web: история очков — «Обмен: <товар>» и «Возврат: <товар>»"
```

---

### Task 8: Features `buy-item` and `equip-cosmetic`

**Files:**
- Create: `web/src/features/buy-item/{index.ts,model/use-buy-item.ts,ui/buy-dialog.tsx,ui/buy-button.tsx}`
- Create: `web/src/features/equip-cosmetic/{index.ts,model/use-equip.ts,ui/equip-button.tsx}`

- [ ] **Step 1: `model/use-buy-item.ts`**

```ts
// web/src/features/buy-item/model/use-buy-item.ts — POST /me/shop/buy; refreshes balance, my shop and stock.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_POINTS_KEY } from "@/entities/points";
import { MY_SHOP_KEY, SHOP_KEY } from "@/entities/shop";
import type { BuyBody, BuyResult, MyPoints } from "@/types/api";

export const useBuyItem = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: BuyBody) => apiFetchWithError<BuyResult>("/me/shop/buy", token, { method: "POST", body: JSON.stringify(body) }),
    onSuccess: (r) => {
      qc.setQueryData<MyPoints>(MY_POINTS_KEY, (old) => (old ? { ...old, points: r.points } : old));
      void qc.invalidateQueries({ queryKey: MY_SHOP_KEY });
      void qc.invalidateQueries({ queryKey: SHOP_KEY });
      void qc.invalidateQueries({ queryKey: ["me", "points-history"] });
    },
    onError: () => { void qc.invalidateQueries({ queryKey: MY_POINTS_KEY }); void qc.invalidateQueries({ queryKey: SHOP_KEY }); },
  });
};
```

- [ ] **Step 2: `ui/buy-dialog.tsx`** — controlled dialog: shows item title, price, balance after; for prizes (`category !== "PROFILE"`) a `<textarea maxLength={200}>` for details; one request id per open (`useState(() => crypto.randomUUID())`, reset when `item` changes); on success shows the done text and a «Закрыть» button; on error shows `t(buyErrorKey(error))`.

```tsx
"use client";
// web/src/features/buy-item/ui/buy-dialog.tsx — confirm a purchase (prizes ask for room nick / tournament wish).
import { useEffect, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { buyErrorKey, itemTitle } from "@/entities/shop";
import type { ShopItem } from "@/types/api";
import { useBuyItem } from "../model/use-buy-item";

export type BuyDialogProps = { item: ShopItem | null; balance: number; onClose: () => void };

export const BuyDialog = ({ item, balance, onClose }: BuyDialogProps) => {
  const t = useTranslations("shop");
  const locale = useLocale();
  const format = useFormatter();
  const n = (v: number) => formatNumber(format, v);
  const buy = useBuyItem();
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [details, setDetails] = useState("");

  useEffect(() => { setRequestId(crypto.randomUUID()); setDetails(""); buy.reset(); }, [item?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!item) return null;
  const title = itemTitle(item, locale);
  const prize = item.category !== "PROFILE";
  const done = buy.isSuccess;

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-w-[440px] p-6" closeLabel={t("buy.close")}>
        <DialogTitle className="pr-10 font-display text-xl">{t("buy.title", { item: title })}</DialogTitle>
        {done ? (
          <>
            <DialogDescription className="mt-3 text-15 text-muted-foreground">{prize ? t("buy.doneOrder") : t("buy.doneCosmetic")}</DialogDescription>
            <button type="button" onClick={onClose} className={cn(pill({ tone: "solid", size: "md" }), "mt-6 w-full")}>{t("buy.close")}</button>
          </>
        ) : (
          <>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-15">
              <dt className="text-muted-foreground">{t("buy.price")}</dt><dd className="num text-right">{n(item.price)}</dd>
              <dt className="text-muted-foreground">{t("buy.after")}</dt><dd className="num text-right">{n(Math.max(0, balance - item.price))}</dd>
            </dl>
            {prize && (
              <label className="mt-5 block">
                <span className="text-13 font-semibold">{t("buy.details")}</span>
                <textarea value={details} onChange={(e) => setDetails(e.target.value)} maxLength={200} rows={3}
                  className="mt-2 w-full resize-none rounded-xl border border-line bg-surface-2 p-3 text-15 outline-none focus:border-brand" />
                <span className="mt-1 block text-xs text-muted-foreground">{t("buy.detailsHint")}</span>
              </label>
            )}
            {buy.isError && <p role="alert" className="mt-4 text-13 text-brand-text">{t(buyErrorKey(buy.error))}</p>}
            <div className="mt-6 flex gap-3">
              <button type="button" onClick={onClose} className={cn(pill({ tone: "ghost", size: "md" }), "flex-1")}>{t("buy.cancel")}</button>
              <button type="button" disabled={buy.isPending}
                onClick={() => buy.mutate({ itemId: item.id, requestId, details: prize && details.trim() ? details.trim() : undefined })}
                className={cn(pill({ tone: "solid", size: "md" }), "flex-1 disabled:opacity-60")}>
                {t("buy.confirm", { price: n(item.price) })}
              </button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
```

- [ ] **Step 3: `ui/buy-button.tsx`** — the action on a card; decides the label/state from the item, my shop and balance; guests → `useAuthGuard`:

```tsx
"use client";
// web/src/features/buy-item/ui/buy-button.tsx — «Обменять» / «Ещё N» / «Скоро» / «Куплено» on a shop card.
import { useFormatter, useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAuthGuard } from "@/shared/api";
import type { ShopItem } from "@/types/api";

export type BuyButtonProps = { item: ShopItem; balance: number | null; owned: boolean; lockedBy: string | null; onBuy: (item: ShopItem) => void };

export const BuyButton = ({ item, balance, owned, lockedBy, onBuy }: BuyButtonProps) => {
  const t = useTranslations("shop.card");
  const format = useFormatter();
  const guard = useAuthGuard();
  const quiet = cn(pill({ tone: "ghost", size: "sm" }), "pointer-events-none text-muted-foreground");
  if (item.soon) return <span className={quiet}>{t("soon")}</span>;
  if (owned) return <span className={quiet}>{t("owned")}</span>;
  if (item.left === 0) return <span className={quiet}>{t("soldOut")}</span>;
  if (lockedBy) return <span className={quiet}>{t("needsPrev", { prev: lockedBy })}</span>;
  if (balance != null && balance < item.price) return <span className={cn(quiet, "bg-surface-2")}>{t("missing", { n: formatNumber(format, item.price - balance) })}</span>;
  return <button type="button" onClick={guard(() => onBuy(item))} className={pill({ tone: "solid", size: "sm" })}>{t("buy")}</button>;
};
```

(`guard` signature: read `src/shared/api/use-auth-guard.ts` — if it returns a handler that takes the click event, wrap accordingly.)

- [ ] **Step 4: `index.ts`** — `export { BuyDialog } from "./ui/buy-dialog"; export { BuyButton } from "./ui/buy-button";`

- [ ] **Step 5: `equip-cosmetic`** — `model/use-equip.ts`:

```ts
// web/src/features/equip-cosmetic/model/use-equip.ts — POST /me/shop/equip.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_SHOP_KEY } from "@/entities/shop";
import type { EquipBody, MyShop } from "@/types/api";

const FIELD = { FRAME: "frame", NICK: "nick", BADGE: "badge" } as const;

export const useEquip = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EquipBody) => apiFetchWithError<{ ok: true }>("/me/shop/equip", token, { method: "POST", body: JSON.stringify(body) }),
    onMutate: (body) => {
      qc.setQueryData<MyShop>(MY_SHOP_KEY, (old) => (old ? { ...old, equipped: { ...old.equipped, [FIELD[body.slot]]: body.itemId } } : old));
    },
    onSettled: () => { void qc.invalidateQueries({ queryKey: MY_SHOP_KEY }); void qc.invalidateQueries({ queryKey: ["me", "profile"] }); },
  });
};
```

`ui/equip-button.tsx`:

```tsx
"use client";
// web/src/features/equip-cosmetic/ui/equip-button.tsx — «Надеть» / «Снять» for an owned cosmetic.
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import type { EquipBody } from "@/types/api";
import { useEquip } from "../model/use-equip";

export type EquipButtonProps = { itemId: string; slot: EquipBody["slot"]; equipped: boolean };

export const EquipButton = ({ itemId, slot, equipped }: EquipButtonProps) => {
  const t = useTranslations("shop.card");
  const equip = useEquip();
  return (
    <button type="button" disabled={equip.isPending} onClick={() => equip.mutate({ slot, itemId: equipped ? null : itemId })}
      className={pill({ tone: equipped ? "ghost" : "active", size: "sm" })}>
      {equipped ? t("unequip") : t("equip")}
    </button>
  );
};
```

`index.ts` — `export { EquipButton } from "./ui/equip-button";`

- [ ] **Step 6: Check** — `npx tsc --noEmit && npx eslint src/features/buy-item src/features/equip-cosmetic` → clean.

- [ ] **Step 7: Commit**

```bash
git add web/src/features/buy-item web/src/features/equip-cosmetic
git commit -m "web: обмен очков (диалог) и экипировка косметики"
```

---

### Task 9: Widget `shop` and route `/shop`

Layout = design `arHZBVq5K_` (desktop) / `9U6cHfv3WT` (mobile). Sections top to bottom: hero (eyebrow, h1, lead) + balance tile with ticket progress; «Как заработать» (4 tiles; on mobile a vertical list); tabs Все / Турниры / Мерч / Профиль / Подписки that scroll to section ids `shop-tourney`, `shop-merch`, `shop-profile`, `shop-subs` + «Мои заказы · N» on the right; Турниры (4 ticket cards, desktop grid 4 columns, mobile horizontal scroll); Мерч (3 cards «Скоро»); Профиль (4 featured cosmetic cards + «Все 34 →» to `/shop/profile`); subscriptions teaser (dashed border); rules footnote; «Мои заказы» list (signed-in users with orders) with id `shop-orders`.

**Files:** `web/src/widgets/shop/{index.ts,ui/*.tsx}`, `web/src/app/[locale]/shop/page.tsx`

- [ ] **Step 1: `ui/reward-card.tsx`** — ticket / merch card. Ticket art: the pink rotated ticket with notches (`$5`, «PokerLife · билет», «бай-ин или бэкинг»); merch art: lucide icon (`Shirt`, a cap — use lucide `HardHat`? no: use `Shirt` for t-shirt and hoodie and `GraduationCap`-free choice: pick lucide icons that exist — `Shirt` for both shirts, `Crown` is wrong; if no cap icon exists in lucide-react, use `Shirt` for all three) blurred with a «Скоро» label. Stock badge top-right «Осталось 33 из 40». Body: title, sub, price with the coin chip, `actions` slot (the BuyButton).

```tsx
// web/src/widgets/shop/ui/reward-card.tsx — a ticket or merch card (design RewardCard).
import type { ReactNode } from "react";
import { Shirt } from "lucide-react";
import { cn } from "@/lib/utils";

export type RewardCardProps = { kind: "ticket" | "merch"; usd?: number | null; title: string; sub: string; price: string; stock?: string | null; soon?: boolean; ticketLabel: string; ticketSub: string; soonLabel: string; action: ReactNode };

export const RewardCard = ({ kind, usd, title, sub, price, stock, soon, ticketLabel, ticketSub, soonLabel, action }: RewardCardProps) => (
  <article className="flex min-w-[220px] flex-col overflow-hidden rounded-[20px] border border-ink/9 bg-surface">
    <div className="relative grid h-[150px] place-items-center overflow-hidden bg-surface-2 [background-image:radial-gradient(180px_120px_at_30%_0%,color-mix(in_srgb,var(--accent-brand)_26%,transparent),transparent_70%)]">
      {kind === "ticket" ? (
        <div className="mt-3.5 flex h-[90px] w-[170px] -rotate-4 flex-col items-center justify-center rounded-xl bg-linear-135 from-brand to-[color-mix(in_srgb,var(--accent-brand)_60%,var(--live))] text-ground shadow-[0_10px_24px_-10px_color-mix(in_srgb,var(--accent-brand)_70%,transparent)] [mask:radial-gradient(circle_9px_at_0_50%,transparent_98%,#000)_left/51%_100%_no-repeat,radial-gradient(circle_9px_at_100%_50%,transparent_98%,#000)_right/51%_100%_no-repeat]">
          <span className="text-[9px] font-bold tracking-[0.16em] uppercase opacity-75">{ticketLabel}</span>
          <b className="my-1 font-display text-4xl leading-none tracking-[-0.03em]">${usd}</b>
          <span className="text-[10px] font-semibold opacity-75">{ticketSub}</span>
        </div>
      ) : (
        <Shirt aria-hidden className={cn("size-20 text-ink", soon && "scale-115 opacity-55 blur-[9px]")} />
      )}
      {soon && <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/18 bg-ground/70 px-4.5 py-2 font-display text-13 tracking-[0.06em] uppercase backdrop-blur">{soonLabel}</span>}
      {stock && <span className="absolute top-2.5 right-2.5 rounded-full bg-ground/70 px-2 py-0.5 text-xs-plus font-semibold">{stock}</span>}
    </div>
    <div className="flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4">
      <h4 className="font-display text-base leading-tight tracking-[-0.02em]">{title}</h4>
      <p className="min-h-[35px] text-[12.5px] leading-snug text-muted-foreground">{sub}</p>
      <div className="mt-auto flex items-center justify-between gap-2 pt-2">
        <span className="num inline-flex items-center gap-1.5 text-15"><span aria-hidden className="size-4 rounded-full border-2 border-dashed border-ground/70 bg-live" />{price}</span>
        {action}
      </div>
    </div>
  </article>
);
```

(If a Tailwind class above is not valid in v4, e.g. `bg-linear-135` or the arbitrary `mask`, replace it with an inline `style` — check by looking at the page.)

- [ ] **Step 2: `ui/profile-card.tsx`** — cosmetic card: art = `CosmeticPreview` with the kind label top-left («Рамка» / «Ник» / «Значок у ника»), body = title, sub (one line from the catalog: frames «Рамка аватара», nick «Цвет ника в комментариях, рейтинге и ленте», badge «Ступень {rank} из 10 «Океана»»), price, action. Whole card links to `/shop/profile` except the action button. Same shell classes as `RewardCard`.

- [ ] **Step 3: `ui/balance-tile.tsx`**, **`ui/earn-tiles.tsx`**, **`ui/shop-tabs.tsx`**, **`ui/subs-teaser.tsx`**, **`ui/my-orders.tsx`** — straightforward markup from the design:
  - `BalanceTile({ balance, progress })`: eyebrow «Твой баланс», coin + `num` 44px balance; progress row «До билета $5 · ещё 260» with a bar (`width: percent%`, gradient brand → live), or «Хватает на билет $5»; guests: a sign-in pill (`goToSignIn`) instead of the balance.
  - `EarnTiles()`: 4 tiles — Каждый день `+10` (no link), Угадай исход `пул` → `/predictions`, Квиз `+10` → `/learn/quiz`, Позови друга `10%` → `/me/predictions`. Icon square 34px `bg-brand/14` with lucide `CalendarCheck`, `Target`, `GraduationCap`, `UserRoundPlus`; amount right-aligned `num text-brand`. Desktop: grid of 4; mobile: stacked list.
  - `ShopTabs({ counts, ordersCount })`: `SegmentedTabs` or `Chip`s; clicking scrolls `document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })`; «Все» scrolls to top of the sections. Counts: Все = items total, Турниры 4, Мерч «скоро», Профиль 34, Подписки «скоро». «Мои заказы · N» link scrolls to `shop-orders` (only when N > 0).
  - `SubsTeaser()`: dashed tile with `Sparkles` icon in `bg-live/16`.
  - `MyOrders({ orders, locale })`: list of `{ item title, price, status label (orders.NEW|DONE|CANCELLED), note when present, date }`; item title via a lookup in the shop items passed as a prop.

- [ ] **Step 4: `ui/shop-view.tsx`** (client) — composes everything:

```tsx
"use client";
// web/src/widgets/shop/ui/shop-view.tsx — the /shop page body.
import { useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import { PAGE } from "@/lib/ui";
import { Link } from "@/i18n/navigation";
import { byCategory, featuredProfile, itemTitle, ticketProgress, useMyShop, useShop } from "@/entities/shop";
import { lookKind } from "@/entities/cosmetic";
import { BuyButton, BuyDialog } from "@/features/buy-item";
import { useMyPoints } from "@/entities/points";
import type { ShopItem } from "@/types/api";
// + local ui imports
```

  Logic: `const { data: shop } = useShop(); const { data: me } = useMyShop(); const { data: points } = useMyPoints();` balance = `points?.points ?? me?.points ?? null`; `owned = new Set(me?.owned ?? [])`; `lockedBy(item)` = for `BADGE` with rank > 1 whose previous rank (find in shop items by `slot === "BADGE" && rank === item.rank - 1`) is not owned → that item's title; `const [buying, setBuying] = useState<ShopItem | null>(null)`; render `<BuyDialog item={buying} balance={balance ?? 0} onClose={() => setBuying(null)} />`. Prices via `formatNumber`. Stock label `t("card.left", { left, stock })` when `stock != null`. Keep the file ≤ 200 lines by moving section markup into `section-head.tsx` if needed (title + note + optional right link).

- [ ] **Step 5: `index.ts`** — `export { ShopView } from "./ui/shop-view";`

- [ ] **Step 6: Route** — `web/src/app/[locale]/shop/page.tsx`, prefetching the public catalog like `predictions/page.tsx` does with the leaderboard:

```tsx
import { setRequestLocale, getTranslations } from "next-intl/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { makeQueryClient } from "@/lib/query-client"; // use the same import predictions/page.tsx uses
import { shopQuery } from "@/entities/shop";
import { ShopView } from "@/widgets/shop";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const t = await getTranslations({ locale: (await params).locale, namespace: "shop" });
  return { title: t("title"), description: t("lead") };
}

export default async function ShopPage({ params }: Props) {
  setRequestLocale((await params).locale);
  const qc = makeQueryClient();
  await qc.prefetchQuery(shopQuery({ next: { revalidate: 60 } } as RequestInit)).catch(() => undefined);
  return <HydrationBoundary state={dehydrate(qc)}><ShopView /></HydrationBoundary>;
}
```

(Mirror exactly how `predictions/page.tsx` builds the query client, passes `init` for server fetches and handles errors; adapt imports.)

- [ ] **Step 7: Check** — `npx tsc --noEmit && npx eslint src/widgets/shop src/app/[locale]/shop` → clean. Every `.tsx` ≤ 200 lines.

- [ ] **Step 8: Commit**

```bash
git add web/src/widgets/shop web/src/app/[locale]/shop/page.tsx
git commit -m "web: страница магазина очков /shop"
```

---

### Task 10: Widget `shop-cosmetics` and route `/shop/profile`

Layout = design `vSeHaMmtJP`: back link «← Магазин», h1 «Награды профиля», lead; three sections — «Рамки аватара» (16 tiles, grid 8 columns desktop / 2–3 mobile), «Цвет ника» (8 tiles), «Значок у ника — «Океан»» (10 tiles with pips) + credit line. Each tile: number badge (1–34), preview (`CosmeticPreview size="tile"` with the signed-in user's avatar and nickname from `useMyProfile` — fallback `pokerfox`, no avatar), title, price; action row: not owned → `BuyButton` (opens the shared `BuyDialog`); owned → `EquipButton` (equipped state from `MyShop.equipped`).

**Files:** `web/src/widgets/shop-cosmetics/{index.ts,ui/cosmetics-catalog.tsx,ui/cosmetic-tile.tsx}`, `web/src/app/[locale]/shop/profile/page.tsx`

- [ ] **Step 1:** `cosmetic-tile.tsx` — props `{ n, item, title, price, preview, action }`, markup like the design tile (`rounded-[14px] bg-surface border-ink/9`, preview area `h-[140px] bg-surface-2`, number badge top-left).
- [ ] **Step 2:** `cosmetics-catalog.tsx` (client): `useShop`, `useMyShop`, `useMyPoints`, `useMyProfile` (`@/entities/viewer`); split `PROFILE` items by `slot`; numbering continues 1..34 across sections; slot → equipped field `{ FRAME: "frame", NICK: "nick", BADGE: "badge" }`.
- [ ] **Step 3:** Route `shop/profile/page.tsx` — same prefetch as `/shop`; metadata title `t("catalog.title")`.
- [ ] **Step 4: Check and commit**

```bash
npx tsc --noEmit && npx eslint src/widgets/shop-cosmetics "src/app/[locale]/shop"
git add web/src/widgets/shop-cosmetics "web/src/app/[locale]/shop/profile/page.tsx"
git commit -m "web: каталог косметики /shop/profile — покупка и экипировка"
```

---

### Task 11: Header chip popover (desktop) and mobile menu link

Design `Chd2C9loUs`: a 360px card under the chip — header (coin, balance, «Забрать +10» or «Бонус дня забран»); «Заработать» rows: «Каждый день +10», «Угадай исход → прогнозы»; «Потратить» rows: «Билеты в турниры от 1 500 → /shop#shop-tourney», «Рамки и значки от 300 → /shop/profile»; progress «До билета $5 ещё 260» with the bar; buttons «В магазин» (solid → `/shop`) and «История очков» (ghost → `/me/predictions`).

**Files:** `web/src/components/ui/popover.tsx` (create), `web/src/widgets/points-chip/{index.ts,ui/points-chip.tsx,ui/points-popover.tsx}` (create; `points-chip.tsx` moved with `git mv` from `src/components/predictions/points-chip.tsx`), `web/src/components/header.tsx`, `web/src/components/mobile-menu.tsx`

FSD: the chip is a widget (it composes `entities/points`, `entities/shop` and `features/daily-checkin`); legacy `header.tsx` / `mobile-menu.tsx` import it from `@/widgets/points-chip` (legacy may import any layer). The widget never imports another widget.

- [ ] **Step 1: `popover.tsx`** — a thin wrapper over `@base-ui/react/popover` in the style of `dialog.tsx`. Read `web/node_modules/@base-ui/react/popover` (its `index.d.ts` / docs) for the parts: `Root`, `Trigger`, `Portal`, `Positioner` (`side`, `align`, `sideOffset`), `Popup`. Export `Popover` (Root), `PopoverTrigger`, `PopoverContent` (Portal + Positioner with `sideOffset={10}` `align="end"` + Popup with classes `z-[60] w-[360px] rounded-tile border border-ink/9 bg-surface p-5 shadow-2xl transition data-ending-style:opacity-0 data-starting-style:opacity-0`).
- [ ] **Step 2: `widgets/points-chip/ui/points-popover.tsx`** — `PointsPopoverBody({ points, checkinAvailable, onCheckin, pending })` using `useShop()` for «от N» (min price per group: TOURNEY items not soon; PROFILE items) and `ticketProgress`. Links via `Link` from `@/i18n/navigation` (`href={{ pathname: "/shop", hash: "shop-tourney" }}` if the typed `Link` supports hash; else `"/shop#shop-tourney"`).
- [ ] **Step 3: `widgets/points-chip/ui/points-chip.tsx`** — `git mv` the legacy file here, convert to `export const PointsChip = ({ … }: PointsChipProps) =>`, hooks from `@/entities/points` and `@/features/daily-checkin`; `index.ts` exports `PointsChip`; update the imports in `header.tsx` and `mobile-menu.tsx`. Then: the full (non-compact) chip becomes a `PopoverTrigger` (`render={<button type="button" … />}`) instead of the `<Link href="/predictions">`; keep the «Забрать +10» button outside the trigger (clicking it must not toggle the popover; `stopPropagation`). The compact variant (md only) stays as is.
- [ ] **Step 4: `mobile-menu.tsx`** — under the `PointsChip` in the menu add a row link «В магазин» → `/shop` (use the menu's existing row/link styling; close the sheet on click like other links there).
- [ ] **Step 5: Check and commit**

```bash
npx tsc --noEmit && npx eslint
git add web/src/components/ui/popover.tsx web/src/widgets/points-chip web/src/components/predictions/points-chip.tsx web/src/components/header.tsx web/src/components/mobile-menu.tsx
git commit -m "web: попап очков на чипе в шапке, «В магазин» в мобильном меню"
```

---

### Task 12: «На что потратить» on `/predictions`

**Files:** `web/src/app/[locale]/predictions/predictions-aside.tsx`

- [ ] **Step 1:** In the signed-in balance `Tile`, after the check-in button and before `pointsNote`, add a link row:

```tsx
<Link href="/shop" className="mt-3 flex items-center gap-3 rounded-xl bg-surface-2 px-3.5 py-3 transition-colors hover:bg-surface-2/70">
  <ShoppingBag aria-hidden className="size-5 text-brand" />
  <span className="flex-1"><b className="block text-13 font-semibold">{t("spendOn")}</b><span className="text-xs text-muted-foreground">{t("spendOnSub")}</span></span>
  <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
</Link>
```

(`ShoppingBag`, `ChevronRight` from `lucide-react`; `Link` from `@/i18n/navigation` — already imported in the file for the leaderboard link.) Guests: add the same row under the sign-in pill.

- [ ] **Step 2: Check and commit**

```bash
npx tsc --noEmit && npx eslint "src/app/[locale]/predictions/predictions-aside.tsx"
git add "web/src/app/[locale]/predictions/predictions-aside.tsx"
git commit -m "web: «На что потратить» на странице прогнозов"
```

---

### Task 13: Full check, look in the browser, PR

- [ ] **Step 1:** `cd $WT/web && npx vitest run && npx eslint && npx tsc --noEmit`; `cd $WT/api && npx vitest run && npx tsc --noEmit` → all green.
- [ ] **Step 2: Run locally** — dev DB up (`docker compose -f docker-compose.dev.yml up -d` in the main copy), `cd $WT/api && npm run dev`, `cd $WT/web && npm run dev`. Sign in with a dev user; give it points with `parser/bin/nr-admin points adjust <email> +20000 --note test` against local (`DOTENV_CONFIG_PATH` → local env as in `newsroom/guides/operator.md`) — or via SQL on the local DB.
- [ ] **Step 3: Look** (desktop 1280 and mobile 390, dark and light theme) at `/shop`, `/shop/profile`, `/predictions`, the header chip popover, the mobile menu. Compare with the Doop frames. Buy a frame → balance drops, «Надеть» appears, equip → state persists after reload; buy a $5 ticket → dialog with details → «Мои заказы» shows «В работе»; history on `/me/predictions` shows «Обмен: Билет или бэкинг $5». A fresh account (< 30 days) gets «Призы доступны аккаунтам старше 30 дней».
- [ ] **Step 4:** Fix what looks wrong (commit per fix). Then, only when the owner asks: push `feat/points-shop-2` and open the PR «Магазин очков 2 — веб: /shop, каталог косметики, попап очков».

---

## Self-review notes

- Coverage vs roadmap part 2: `/shop` desktop+mobile (T9), tabs scroll (T9), balance + progress (T3, T9), earn tiles (T9), buy dialog with reasons (T3, T8), «Мои заказы» (T9), popover (T11), «На что потратить» (T12). Added: cosmetics catalog + equip (T5, T10) because the shop's «Все 34 →» needs a target and the API already supports equip; history naming (T1, T7). Deferred: achievements links (part 5), cosmetics on other users (part 3).
- Names across tasks: `SHOP_KEY`, `MY_SHOP_KEY`, `shopQuery`, `useShop`, `useMyShop`, `byCategory`, `featuredProfile`, `FEATURED_PROFILE_IDS`, `ticketProgress`, `buyErrorKey`, `itemTitle`; `FRAME_LOOKS`, `NICK_LOOKS`, `OCEAN_LOOKS`, `lookKind`, `AvatarFrame`, `StyledNick`, `OceanBadge`, `CosmeticPreview`; `useBuyItem`, `BuyDialog`, `BuyButton`, `useEquip`, `EquipButton`; `ShopView`; message namespace `shop`.
- FSD map: entities `shop`, `cosmetic`, `points`; features `buy-item`, `equip-cosmetic`, `daily-checkin`; widgets `shop`, `shop-cosmetics`, `points-chip`; app routes `shop`, `shop/profile`. Widgets `shop` and `shop-cosmetics` both use `features/buy-item` (allowed: widget → feature), never each other.
- Known soft spots for the implementer: base-ui Popover part names (read the package), Tailwind v4 arbitrary classes (fall back to `style`), the `useAuthGuard` signature, the avatar component to reuse.
