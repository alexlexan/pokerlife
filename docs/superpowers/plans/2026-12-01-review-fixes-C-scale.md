# Review fixes C — scale while data is small Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the wave-3 findings of the 2026-12-01 review: indexes for the real queries, bounded endpoints, money sums that never mix currencies, batched agent writes, optimized images, cached HTML and a lighter feed, a sitemap that survives thousands of posts.

**Architecture:** One Prisma migration for indexes and the normalized `prizeUsd`; pagination helpers in `api/src/lib/paging.ts`; feed DTO split into list vs detail; Next.js 16 static params + `setRequestLocale` so pages become ISR; images through `next/image` with `sharp`.

**Tech Stack:** Prisma 7 / Postgres, Express 5, Next.js 16 (read `web/AGENTS.md` and `web/node_modules/next/dist/docs/` first), next-intl, vitest.

**Decision (money):** amounts stay `Float` (they are whole currency units; doubles are exact far beyond any prize), the bug is mixing currencies. Every stored amount keeps its `currency`; sums use a normalized `prizeUsd` (results) filled at write time from a small FX table. `Decimal` would turn every amount into a JSON string across API and web for no gain at this scale.

**Conventions:** as in plans A/B. Not in prod → migrations via `prisma migrate diff … && migrate deploy && generate`. The plan's code is the spec; adapt names to the real files (read them first).

---

### Task 1: Indexes for the real query patterns + stable feed cursor

**Files:** `api/prisma/schema.prisma`, new migration; `api/src/routes/posts.ts`, `api/src/routes/comments*.ts` (cursor ordering)

- [ ] **Step 1:** schema additions

```prisma
model Post {
  // …
  @@index([published, createdAt(sort: Desc), id])
  @@index([published, category, createdAt(sort: Desc)])
  @@index([playerId, published, createdAt(sort: Desc)])
  @@index([festivalId, published, createdAt(sort: Desc)])
}
model PlayerResult {
  // …
  @@index([playerId, date(sort: Desc)])
  @@index([date])
  @@index([eventId, position])
}
model Event {
  // …
  @@index([festivalId, startDate])
}
```

  Remove the now-redundant single-column `@@index([playerId])` on PlayerResult and `@@index([festivalId])` on Event only if the new composite starts with that column (it does).
- [ ] **Step 2:** generate + deploy the migration (`…_query_indexes`).
- [ ] **Step 3:** feed ordering: everywhere `orderBy: { createdAt: "desc" }` is used with a cursor, use `orderBy: [{ createdAt: "desc" }, { id: "desc" }]` (posts feed, player posts, festival posts, comments if cursor-paged). Agents set `createdAt` themselves (TG dates), so ties happen.
- [ ] **Step 4: Verify** with `EXPLAIN` on the local DB (psql is not installed — use `prisma.$queryRawUnsafe("EXPLAIN SELECT … ")` in a scratch script under `api/src/` and delete it) that the feed query uses `Post_published_createdAt_id_idx`. `cd api && npx vitest run && npx tsc --noEmit -p .`. **Commit** `perf(api): indexes for feed, player, festival and results queries; stable cursor order`.

---

### Task 2: Bounded public endpoints

**Files:** Create `api/src/lib/paging.ts` + test; Modify `api/src/routes/players.ts`, `festivals.ts`, `events.ts`, `agent/index.ts` (recent), `agent/players.ts` (index); web callers in `web/src/lib/queries.ts` / pages that read these lists.

- [ ] **Step 1: Failing test** `api/src/lib/paging.test.ts`

```ts
import { describe, it, expect } from "vitest";
import { parseLimit } from "./paging";

describe("parseLimit", () => {
  it("defaults, clamps and rejects junk", () => {
    expect(parseLimit(undefined, 20, 100)).toBe(20);
    expect(parseLimit("500", 20, 100)).toBe(100);
    expect(parseLimit("0", 20, 100)).toBe(1);
    expect(parseLimit("abc", 20, 100)).toBe(20);
    expect(parseLimit(["7"], 20, 100)).toBe(7);
  });
});
```

- [ ] **Step 2: Implement** `api/src/lib/paging.ts`

```ts
/** ?limit= parsed safely: default when missing/junk, clamped to [1, max]. */
export function parseLimit(raw: unknown, def: number, max: number): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = typeof v === "string" ? parseInt(v, 10) : NaN;
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(1, n));
}
```

- [ ] **Step 3: Apply**
  - `GET /players`: `?limit` (default 60, max 200) + `?cursor` (id) ordered `[{ totalLive: "desc" }, { id: "asc" }]`; month earnings via `prisma.playerResult.groupBy({ by: ["playerId"], where: { date: { gte }, online: false }, _sum: { prizeUsd: true } })` restricted to the returned player ids (prizeUsd from Task 3; until then `prize`).
  - `GET /festivals`: validate `status` against the enum (400 otherwise), `?limit` (default 50, max 100); events inside reduced to the fields the list needs (already) — keep.
  - `GET /events`: `?limit` (default 50, max 100), validate `status`; replace nested `results take:3` per event with one `playerResult.findMany({ where: { eventId: { in: ids }, position: { lte: 3 } } })` grouped in JS (no N+1).
  - `GET /players/:slug`: results limited to the last 2 years + `resultsTotal` count; new `GET /players/:slug/results?cursor&limit` for «Показать все».
  - `GET /festivals/:slug`: results per event capped at top 20 by position + `resultsTotal` per event; new `GET /festivals/:slug/events/:eventSlug/results` for the full table.
  - `GET /agent/recent`: cap 300 rows; `GET /agent/players`: select only `slug, nameEn, nameRu, aliases, hendonmobId, tgChannel, isActive`.
  - `stories.ts` `Number(limit)` → `parseLimit`.
  - Web: player and festival pages use `resultsTotal` to render «Показать все (N)» that loads the new endpoints with TanStack `useInfiniteQuery`; players list page loads more on scroll/button.
- [ ] **Step 4: Verify** api + web tests/tsc; open `/ru/players`, `/ru/players/nikita-kuznetsov`, `/ru/events/triton-north-cyprus-2026` in Chrome and check nothing disappeared. **Commit** `perf(api): bounded list endpoints, no N+1 on events, paged results`.

---

### Task 3: Money never mixes currencies

**Files:** `api/prisma/schema.prisma` (+migration), create `api/src/lib/fx.ts` + test, modify `api/src/lib/aggregates.ts` (+test), `api/src/routes/agent/players.ts` (results write), `api/src/routes/agent/festivals.ts` (event totals), web derive helpers that sum prizes.

- [ ] **Step 1: Failing tests** `api/src/lib/fx.test.ts`

```ts
import { describe, it, expect } from "vitest";
import { toUsd } from "./fx";

describe("toUsd", () => {
  it("passes USD through and converts known currencies", () => {
    expect(toUsd(1000, "USD")).toBe(1000);
    expect(toUsd(1000, null)).toBe(1000);           // legacy rows: USD
    expect(toUsd(1000, "EUR")).toBeGreaterThan(1000);
  });
  it("returns null for an unknown currency instead of guessing", () => {
    expect(toUsd(1000, "XYZ")).toBeNull();
  });
});
```

  and in `aggregates.test.ts`: summing `[{prize:100,currency:"EUR",prizeUsd:108},{prize:100,currency:"USD",prizeUsd:100}]` gives `208` (uses `prizeUsd`).
- [ ] **Step 2: Implement** `api/src/lib/fx.ts` — a static table (`USD 1, EUR, GBP, RUB, CAD, AUD, JPY, CNY, HKD, KRW, PHP, VND, INR, BRL, MXN, CZK, PLN, UAH, KZT, BYN, GEL, AMD, AZN, TRY, THB, ZAR, CHF, SEK, NOK, DKK`) with rates as of the commit date and a comment «обновлять раз в квартал»; `toUsd(amount, currency)` → number | null.
  Schema: `PlayerResult.prizeUsd Float?`; `Event.prizePoolUsd Float?`; fill on every write in agent results/festivals routes; one-off backfill in the migration step via a scratch script (`UPDATE` through Prisma using `toUsd`).
  `sumPrizesByPlayer` / `festivalTotals` sum `prizeUsd` / `prizePoolUsd` and report the total in USD; web labels sums as USD.
- [ ] **Step 3: Verify** tests; the player page totals unchanged for USD-only players. **Commit** `fix(api): prize sums in USD via prizeUsd, never mixing currencies`.

---

### Task 4: Agent bulk writes in a few round-trips

**Files:** `api/src/routes/agent/festivals.ts:71-94`, `api/src/routes/agent/players.ts:91-117`

- [ ] **Step 1:** festivals sync: resolve all events with one `findMany({ where: { OR: [{ externalId: { in } }, { slug: { in } }] } })`; then inside the transaction `createMany` for new events and `update`s only for changed ones; transaction `{ timeout: 20_000, maxWait: 5_000 }`.
- [ ] **Step 2:** results add: same — one query for known externalIds and manual keys (already), `createMany` for creates, updates in a loop only for existing; `{ timeout: 20_000 }`.
- [ ] **Step 3:** add a test for the planning function if logic moved into `lib/` (keep `planResults` tests green). Time a sync of 70 events locally before/after (log ms) and put the numbers in the commit body.
- [ ] **Commit** `perf(api): festival sync and results add in bulk, explicit transaction timeouts`.

---

### Task 5: Optimized images

**Files:** `web/next.config.ts`, every `<Image … unoptimized>` (grep), `web/src/components/feed/markdown-text.tsx:116`, `image-carousel.tsx:43`, `post-modal.tsx:366`, `web/package.json` (sharp), `web/Dockerfile`

- [ ] **Step 1:** `next.config.ts` `images: { formats: ["image/avif", "image/webp"], minimumCacheTTL: 86400, remotePatterns: [life-ynoig.cdn.europe.novps.app, pokerdb.thehendonmob.com, doop/pexels hosts only if used in prod data, any other host found by grepping the DB media URLs (`/agent/media` list)] }` — check the Next 16 images docs for the exact option names.
- [ ] **Step 2:** remove `unoptimized` everywhere; keep correct `sizes`; first feed card and festival/player hero get `preload` / `fetchPriority="high"` instead of the deprecated `priority`.
- [ ] **Step 3:** raw `<img>` → `loading="lazy" decoding="async"` (markdown, carousel non-first slides, modal).
- [ ] **Step 4:** `npm i sharp` in web; Dockerfile standalone image includes it (check Next docs for standalone + sharp).
- [ ] **Step 5: Verify** Chrome: feed, player, festival pages render images; network tab shows `/_next/image?…&w=` AVIF/WebP. **Commit** `perf(web): images through next/image (AVIF/WebP), lazy markdown images`.

---

### Task 6: Cached HTML and a light feed

**Files:** `web/src/app/[locale]/layout.tsx` and pages, `web/src/i18n/*`, `api/src/routes/posts.ts` (+DTO), `web/src/types/api.ts`, feed components

- [ ] **Step 1:** next-intl static rendering: `generateStaticParams` returning `routing.locales` in `[locale]/layout.tsx`; `setRequestLocale(locale)` at the top of the layout and every page under `[locale]` (follow next-intl docs for the installed version). Pages that read the session server-side stay dynamic — list them in the commit body.
- [ ] **Step 2:** API list DTO: `GET /posts` returns per item `title`, `titleEn`, `excerpt` (first 280 chars of text), `excerptEn`, media, counts, author — not the full `text`/`textEn`; the modal/post page fetches `GET /posts/:slug` for the full text. Add `?lang=ru|en` so only one language's excerpt is sent. `likedByMe` moves to `GET /posts/likes?ids=…` (auth) so the list itself is cacheable; list responses get `Cache-Control: public, s-maxage=30, stale-while-revalidate=120` when no auth header.
- [ ] **Step 3:** home page first page 18 posts (was 50); video `preload="none"` with poster.
- [ ] **Step 4:** like/comment counters as columns (`Post.likeCount`, `Post.commentCount`) updated in the same transaction as like/comment writes; backfill in the migration; drop `_count` from the list query.
- [ ] **Step 5: Verify** `curl -sI localhost:3000/ru` twice → second served from cache (`x-nextjs-cache: HIT` or equivalent per docs); feed, modal, post page and likes still work in Chrome. **Commit(s)** `perf(web): static locale params, ISR pages`; `perf: light feed DTO, cacheable lists, like/comment counters`.

---

### Task 7: Sitemap for thousands of posts

**Files:** `api/src/routes/posts.ts` (new `GET /posts/sitemap?cursor`), `web/src/app/sitemap.ts`

- [ ] **Step 1:** API: `GET /posts/sitemap?cursor&limit=5000` → `[{ slug, updatedAt, hasEn, image }]` ordered by id.
- [ ] **Step 2:** web: `generateSitemaps` (one id per 5000 posts, plus static/players/festivals), each sitemap one API call, `lastModified: updatedAt`. Add a Google News sitemap route for posts of the last 48 h (`/news-sitemap.xml`, check Next 16 route handler docs) and reference both from `robots.ts`.
- [ ] **Step 3: Verify** `curl localhost:3000/sitemap.xml` and a chunk; xmllint if available. **Commit** `feat(web): chunked sitemaps from a lean API endpoint, news sitemap`.

---

## Later (plan D, not now)

Shared API types (zod schemas in `api/` consumed by `web/`), unified API error format `{error, message}`, next-intl formatters for all dates/numbers, intercepting-route post modal instead of manual `pushState`, server components for festival/player/post pages with client islands, a11y focus rings + aria labels, text/radius scale tokens, remove `ui/button.tsx` and move `shadcn` to devDependencies, role-scoped agent API tokens (`posts edit`-only token for the proofreader), separate `API_JWT_SECRET`, `tgChannel` normalized + unique, Festival→Event `Restrict`, `Timestamptz`.

## Self-review

Wave-3 coverage: indexes + cursor (T1), unbounded queries/N+1 (T2), money (T3), long interactive transactions (T4), images (T5), ISR + heavy feed + cache headers + counters (T6), sitemap (T7). Cost/run frequency was done in plan A (launchd 4×/day). Notion as bottleneck: limiter fixed in A; moving workflow state to the DB is out of scope by owner decision (DB owns published posts only).
