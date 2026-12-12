# My Profile 2 — «Мои прогнозы», referral, points history — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tab «Мои прогнозы» on `/me/predictions`: four stat tiles, the user's markets (open/waiting and settled), a referral card with the link `pokerlife.ru/r/<code>` (the inviter gets 10% of the points the friend earns), and the points history.

**Architecture:** Part 2 of 5 — roadmap `docs/superpowers/plans/2026-12-12-my-profile-roadmap.md`; builds on part 1 (`/me`, `ME_TABS`, `publicUser`). Design: Doop canvas «PokerLife — Redesign», frames «Мой профиль — мои прогнозы и рефералы (desktop)» `THJcf6NqVG` and «Мои прогнозы (mobile)» `fh5DI7q29Z`. API: `User.referredById` (self-relation), `User.refCode` (the link code), a new ledger reason `REFERRAL`, one helper `creditReferrer()` called next to every earning (check-in, quiz, won prediction), and a new router `api/src/routes/me-activity.ts` (history, my markets, referrals, claim). Web (FSD): features `claim-referral` (mounted once in the locale layout) and `invite-friends`, widgets `my-predictions` and `points-history`, route `app/[locale]/me/predictions`, and a cookie-setting route handler `app/[locale]/r/[code]`.

**Tech Stack:** Express 5 + Prisma 7, zod contracts → `web/src/types/contracts.d.ts`, vitest + `api/test/fakePrisma.ts`; Next.js 16 App Router, TanStack Query, next-intl, Tailwind v4.

**Decisions (keep them):**
- Share = `floor(earned / 10)` points to the direct inviter, credited in the same transaction as the earning. Earned = `CHECKIN` (+10 → 1), `QUIZ` (+10 → 1), and the **profit** of a won prediction: per market, the friend's payouts minus all their stakes in it (only in a resolved market, not a refund; only when profit > 0, once per friend per market — a hedge on every outcome earns nothing). Nothing for `SIGNUP`, `REFUND`, `ADJUST`, `STAKE`. Nothing is taken from the friend. A share below 1 is not written.
- No share when the inviter or the friend is banned. No bonus for bringing a friend. Only direct referrals.
- Idempotency key of a share: `ref:<key of the earning entry>` (e.g. `ref:checkin:u2:2026-12-12`, `ref:settle:<marketId>:<userId>` — the settle share has no earning entry of its own, its sourceKey is `settle:<marketId>:<userId>`). The share entry stores the friend in `PointsEntry.fromUserId` and the earning reason in `note` (`CHECKIN` | `QUIZ` | `PAYOUT`).
- The link is `/r/<code>`, not the nickname (owner, 12.12: nicknames are free names with spaces and Cyrillic). `User.refCode` — 8 chars of `[a-z0-9]` without look-alikes (`0 o 1 l i`), random, unique, created lazily by `GET /me/referrals` (retry on a unique conflict).
- Attribution: `/r/<code>` sets cookie `pl_ref=<code>` for 30 days and redirects to `/predictions`. After sign-in the web posts it once to `POST /me/referrer {code}`; the API links only when the user has no inviter yet, was created less than 7 days ago, the inviter exists, is not the user, is not banned, and was not invited by this user. The cookie is deleted after any answer.
- Tab badges: «Мои прогнозы» shows the number of markets with my stake and no result yet (OPEN or CLOSED); `GET /me/counts` returns `{ predictions }` (part 3 adds `subscriptions` to it). The tab bar reads it through `entities/viewer` (widgets can't read each other).

---

## Working directory and conventions

- Part 1 is not merged yet, so branch from it: `git -C /Users/aleks/Documents/PokerLife worktree add ../PokerLife-me2 -b feat/my-profile-2 feat/my-profile-1` → `$WT=/Users/aleks/Documents/PokerLife-me2`. Copy `api/.env` and `web/.env.local` from the main copy (never commit them). Symlink `api/node_modules` to the main copy; for `web/` run `npm ci` (Turbopack refuses a symlinked `node_modules`; tests/lint work either way).
- Stage files by name; commit trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push to `main`.
- API tests `cd $WT/api && npx vitest run <file>`; web `cd $WT/web && npx vitest run <file>`, `npx eslint <paths>`, `npx tsc --noEmit` (delete `web/.next` first if a dev server ran: its generated types break tsc).
- After any change in `api/src/contracts/*`: `cd $WT/api && npm run contracts` and commit `web/src/types/contracts.d.ts`.
- FSD (`web/AGENTS.md`, `web/eslint.config.mjs`): slices through `index.ts` only; no imports between slices of one layer; arrow components with a named props `type`; files ≤ 200 lines. Legacy `src/components`, `src/hooks`, `src/lib` may be imported from any layer.

## File structure

**API**
- Modify `api/prisma/schema.prisma` — `User.referredById`, `User.referredAt`, `User.refCode`, relation `Referrals`; `PointsEntry.fromUserId`; `PointsReason.REFERRAL`. Migration `referrals`.
- Modify `api/src/lib/points/ledger.ts` — `PointsChange.fromUserId`.
- Create `api/src/lib/points/referral.ts` (+ test) — `referralShare()`, `creditReferrer()`.
- Modify `api/src/lib/points/checkin.ts`, `api/src/routes/me.ts` (quiz), `api/src/lib/points/settle.ts` — call `creditReferrer()`.
- Create `api/src/lib/referral/claim.ts` (+ test) — `canLinkReferrer()` pure rules.
- Create `api/src/lib/referral/code.ts` (+ test) — `newRefCode()`, `isRefCode()`.
- Create `api/src/contracts/activity.ts`; modify `api/src/contracts/index.ts`.
- Create `api/src/routes/me-activity.ts` (+ test); modify `api/src/index.ts` (mount).

**Web**
- `web/src/features/claim-referral/` — `lib/ref-cookie.ts` (+ test), `ui/referral-claim.tsx`, `index.ts`.
- `web/src/app/[locale]/r/[code]/route.ts`.
- `web/src/features/invite-friends/` — `api/use-my-referrals.ts`, `lib/share-links.ts` (+ test), `ui/invite-card.tsx`, `index.ts`.
- `web/src/widgets/points-history/` — `api/use-points-history.ts`, `lib/entry-text.ts` (+ test), `ui/points-history.tsx`, `index.ts`.
- `web/src/widgets/my-predictions/` — `api/use-my-markets.ts`, `lib/stats.ts` (+ test), `ui/stat-tiles.tsx`, `ui/market-groups.tsx`, `ui/my-predictions.tsx`, `index.ts`.
- `web/src/widgets/me-tabs/lib/tabs.ts` (+ test) — tab `predictions`.
- `web/src/app/[locale]/me/predictions/page.tsx`; modify `web/src/app/[locale]/layout.tsx` (mount `ReferralClaim`).
- `web/messages/ru.json`, `web/messages/en.json` — `me.predictions`, `me.invite`, `me.history`.

---

### Task 1: Schema — referrer, `REFERRAL`, `fromUserId`

**Files:**
- Modify: `api/prisma/schema.prisma`
- Create: `api/prisma/migrations/<timestamp>_referrals/migration.sql`

- [ ] **Step 1: Edit the schema.** In `model User` (after `avatarUrl`):

```prisma
  /// Who invited this user (/r/<code>); set once by POST /me/referrer, gets 10% of what this user earns.
  referredById      String?
  referredBy        User?           @relation("Referrals", fields: [referredById], references: [id], onDelete: SetNull)
  referredAt        DateTime?
  referrals         User[]          @relation("Referrals")
  /// Code of this user's referral link /r/<code> (lib/referral/code.ts); created on the first GET /me/referrals.
  refCode           String?         @unique
```
and add `@@index([referredById])` next to `@@index([points])`.

In `model PointsEntry` (after `note`):

```prisma
  /// REFERRAL entries: the friend whose earning produced the share (no FK: the history shows «друг» once they're gone).
  fromUserId String?
```
and extend its `key` doc comment with `| ref:<key of the earning>`.

In `enum PointsReason` add `REFERRAL` after `QUIZ`.

- [ ] **Step 2: Migration.** `prisma migrate dev` needs a TTY; write it by hand. Name the folder with a timestamp later than the newest one in `api/prisma/migrations/` (e.g. `20261213120000_referrals`):

```sql
-- AlterEnum
ALTER TYPE "PointsReason" ADD VALUE 'REFERRAL';

-- AlterTable
ALTER TABLE "PointsEntry" ADD COLUMN "fromUserId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "referredAt" TIMESTAMP(3),
ADD COLUMN "referredById" TEXT,
ADD COLUMN "refCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_refCode_key" ON "User"("refCode");

-- CreateIndex
CREATE INDEX "User_referredById_idx" ON "User"("referredById");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
```

Then: `cd $WT/api && npx prisma migrate deploy && npx prisma generate && npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` — Expected: the diff prints an empty migration (`-- This is an empty migration.`). If the flags differ in this Prisma version, run `npx prisma migrate diff --help` and use the equivalent "database vs schema" form.

- [ ] **Step 3:** `cd $WT/api && npx tsc --noEmit && npx vitest run` — Expected: clean, all pass.

- [ ] **Step 4: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/*_referrals
git commit -m "api(referral): User.referredBy, refCode, PointsReason.REFERRAL, PointsEntry.fromUserId"
```

---

### Task 2: `applyPoints` writes `fromUserId`

**Files:**
- Modify: `api/src/lib/points/ledger.ts`
- Test: `api/src/lib/points/ledger.test.ts`

- [ ] **Step 1: Failing test** — append inside `describe("applyPoints", …)`:

```ts
  it("stores fromUserId (referral shares)", async () => {
    const { tx, calls } = db(1, 1);
    await applyPoints(tx, { userId: "u1", delta: 1, reason: "REFERRAL", key: "ref:checkin:u2:2026-12-12", note: "CHECKIN", fromUserId: "u2" });
    expect(calls[0].sql).toContain('"fromUserId"');
    expect(calls[0].values).toContain("u2");
  });
```

- [ ] **Step 2:** `npx vitest run src/lib/points/ledger.test.ts` — Expected: FAIL (TS error on `fromUserId` or missing column in SQL).

- [ ] **Step 3: Implement** — in `PointsChange` add

```ts
  /** REFERRAL: the friend whose earning this share comes from. */
  fromUserId?: string | null;
```
and change the INSERT to

```ts
  const inserted = await tx.$executeRaw`
    INSERT INTO "PointsEntry" ("id", "userId", "delta", "reason", "key", "marketId", "note", "fromUserId", "createdAt")
    VALUES (${randomUUID()}, ${c.userId}, ${c.delta}, ${c.reason}::"PointsReason", ${c.key}, ${c.marketId ?? null}, ${c.note ?? null}, ${c.fromUserId ?? null}, ${new Date()})
    ON CONFLICT ("key") DO NOTHING`;
```

- [ ] **Step 4:** run the test — PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/points/ledger.ts api/src/lib/points/ledger.test.ts
git commit -m "api(points): applyPoints пишет fromUserId"
```

---

### Task 3: `creditReferrer()` — the 10% share

**Files:**
- Create: `api/src/lib/points/referral.ts`
- Test: `api/src/lib/points/referral.test.ts`

- [ ] **Step 1: Failing test**

```ts
// api/src/lib/points/referral.test.ts
import { describe, it, expect } from "vitest";
import { creditReferrer, referralShare } from "./referral";
import { fakePrisma } from "../../../test/fakePrisma";

describe("referralShare", () => {
  it("is 10% rounded down", () => {
    expect(referralShare(10)).toBe(1);
    expect(referralShare(340)).toBe(34);
    expect(referralShare(9)).toBe(0);
    expect(referralShare(0)).toBe(0);
    expect(referralShare(-50)).toBe(0);
  });
});

/** friend: the row user.findUnique returns for the earning user. */
function db(friend: unknown) {
  const writes: { sql: string; values: unknown[] }[] = [];
  const tx = fakePrisma({
    "user.findUnique": friend,
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      writes.push(a);
      return 1;
    },
  });
  return { tx, writes };
}

const base = { friendId: "u2", earned: 10, source: "CHECKIN" as const, sourceKey: "checkin:u2:2026-12-12" };

describe("creditReferrer", () => {
  it("credits 10% to the inviter with key ref:<sourceKey>", async () => {
    const { tx, writes } = db({ bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } });
    expect(await creditReferrer(tx, base)).toBe(1);
    expect(writes[0].values).toEqual(expect.arrayContaining(["u1", 1, "REFERRAL", "ref:checkin:u2:2026-12-12", "CHECKIN", "u2"]));
  });
  it("passes the market of a won prediction", async () => {
    const { tx, writes } = db({ bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } });
    expect(await creditReferrer(tx, { friendId: "u2", earned: 340, source: "PAYOUT", sourceKey: "settle:s1", marketId: "m1" })).toBe(34);
    expect(writes[0].values).toContain("m1");
  });
  it("nothing without an inviter", async () => {
    const { tx, writes } = db({ bannedAt: null, referredById: null, referredBy: null });
    expect(await creditReferrer(tx, base)).toBe(0);
    expect(writes).toHaveLength(0);
  });
  it("nothing when the friend or the inviter is banned", async () => {
    const a = db({ bannedAt: new Date(), referredById: "u1", referredBy: { bannedAt: null } });
    expect(await creditReferrer(a.tx, base)).toBe(0);
    const b = db({ bannedAt: null, referredById: "u1", referredBy: { bannedAt: new Date() } });
    expect(await creditReferrer(b.tx, base)).toBe(0);
    expect([...a.writes, ...b.writes]).toHaveLength(0);
  });
  it("nothing below 1 point (and no DB read)", async () => {
    const { tx, writes } = db(undefined);
    expect(await creditReferrer(tx, { ...base, earned: 9 })).toBe(0);
    expect(writes).toHaveLength(0);
  });
});
```

- [ ] **Step 2:** `npx vitest run src/lib/points/referral.test.ts` — FAIL (module not found).

- [ ] **Step 3: Implement**

```ts
// api/src/lib/points/referral.ts — the inviter's 10% of what a friend earns (roadmap: my-profile, «Referral»).
import { applyPoints, type Tx } from "./ledger";

export const REFERRAL_PERCENT = 10;

/** The inviter's share of `earned` points: 10%, rounded down; 0 when nothing was earned. */
export const referralShare = (earned: number): number => (earned > 0 ? Math.floor((earned * REFERRAL_PERCENT) / 100) : 0);

export type ReferralSource = "CHECKIN" | "QUIZ" | "PAYOUT";

export type EarningForReferral = {
  friendId: string;
  /** Points the friend earned: the check-in/quiz delta, or a won stake's profit (payout − amount). */
  earned: number;
  source: ReferralSource;
  /** Key of the friend's own ledger entry; the share uses `ref:<sourceKey>`, so it is written once. */
  sourceKey: string;
  marketId?: string | null;
};

/**
 * Call in the transaction that wrote the earning. Returns the points credited (0 = none: no inviter, a ban on
 * either side, a share below 1, or the share was already written).
 */
export async function creditReferrer(tx: Tx, e: EarningForReferral): Promise<number> {
  const share = referralShare(e.earned);
  if (share < 1) return 0;
  const friend = await tx.user.findUnique({
    where: { id: e.friendId },
    select: { bannedAt: true, referredById: true, referredBy: { select: { bannedAt: true } } },
  });
  if (!friend?.referredById || friend.bannedAt || !friend.referredBy || friend.referredBy.bannedAt) return 0;
  const applied = await applyPoints(tx, {
    userId: friend.referredById,
    delta: share,
    reason: "REFERRAL",
    key: `ref:${e.sourceKey}`,
    note: e.source,
    marketId: e.marketId ?? null,
    fromUserId: e.friendId,
  });
  return applied ? share : 0;
}
```

- [ ] **Step 4:** run the test — PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/points/referral.ts api/src/lib/points/referral.test.ts
git commit -m "api(referral): creditReferrer — 10% пригласившему"
```

---

### Task 4: Shares on check-in, quiz and won predictions

**Files:**
- Modify: `api/src/lib/points/checkin.ts`, `api/src/routes/me.ts` (POST `/quiz`), `api/src/lib/points/settle.ts`
- Test: `api/src/routes/me.test.ts`, create `api/src/lib/points/settle.test.ts`

- [ ] **Step 1: Failing tests.**

In `me.test.ts`, find the existing check-in and quiz success tests. Copy each into a new test that adds the fixture `"user.findUnique": { bannedAt: null, referredById: "inviter", referredBy: { bannedAt: null } }`, records every `$executeRaw` call, and asserts that one INSERT carries `"ref:checkin:u1:<today>"` (use the same date helper the existing test uses) / `"ref:quiz:u1"` and the value `"inviter"`. Existing tests that don't stub `user.findUnique` must keep passing: in them `creditReferrer` sees `undefined` (if fakePrisma throws on a missing fixture, add `"user.findUnique": null` to those tests' fixtures).

Create `api/src/lib/points/settle.test.ts`:

```ts
// api/src/lib/points/settle.test.ts
import { describe, it, expect, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { settleMarket } from "./settle";
import { fakePrisma } from "../../../test/fakePrisma";

const market = { id: "m1", status: "CLOSED", outcomes: [{ id: "o1", label: "Да", labelEn: "Yes" }, { id: "o2", label: "Нет", labelEn: "No" }] };

function db(friends: Record<string, unknown>) {
  const inserts: unknown[][] = [];
  h.db = fakePrisma({
    "market.findUnique": market,
    "market.updateMany": { count: 1 },
    "stake.findMany": [
      { id: "s1", userId: "u2", outcomeId: "o1", amount: 100 },
      { id: "s2", userId: "u3", outcomeId: "o2", amount: 300 },
    ],
    "stake.update": {},
    "user.findUnique": (a: { where: { id: string } }) => friends[a.where.id] ?? null,
    $executeRaw: (a: { sql: string; values: unknown[] }) => {
      if (a.sql.includes("INSERT")) inserts.push(a.values);
      return 1;
    },
  });
  return inserts;
}

describe("settleMarket referral shares", () => {
  it("credits 10% of the winner's profit to the inviter", async () => {
    const inserts = db({ u2: { bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } } });
    await settleMarket("m", "o1");
    // u2 staked 100 and gets the whole pool (400 minus whatever computePayouts burns) → profit = payout − 100
    const payout = inserts.find((v) => v.includes("settle:s1"))!;
    const paid = payout.find((x) => typeof x === "number") as number;
    const share = inserts.find((v) => v.includes("ref:settle:s1"));
    expect(share).toBeDefined();
    expect(share).toContain(Math.floor((paid - 100) / 10));
    expect(share).toContain("u1");
  });
  it("no share for the loser, for a refund (void), or without an inviter", async () => {
    let inserts = db({ u3: { bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } } });
    await settleMarket("m", "o1");
    expect(inserts.some((v) => v.some((x) => typeof x === "string" && x.startsWith("ref:")))).toBe(false);
    inserts = db({ u2: { bannedAt: null, referredById: "u1", referredBy: { bannedAt: null } } });
    await settleMarket("m", null);
    expect(inserts.some((v) => v.some((x) => typeof x === "string" && x.startsWith("ref:")))).toBe(false);
  });
});
```

Adjust the fixtures to what `settleMarket` really calls (read `settle.ts` and `payouts.ts`; e.g. if `$transaction` is called with options, fakePrisma's `$transaction` still runs the callback).

- [ ] **Step 2:** run `npx vitest run src/routes/me.test.ts src/lib/points/settle.test.ts` — the new tests FAIL.

- [ ] **Step 3: Implement.**

`checkin.ts` — after the `applyPoints` call:

```ts
    const key = checkinKey(userId, now);
    const granted = await applyPoints(tx, { userId, delta: CHECKIN_POINTS, reason: "CHECKIN", key });
    if (granted) await creditReferrer(tx, { friendId: userId, earned: CHECKIN_POINTS, source: "CHECKIN", sourceKey: key });
```
(import `creditReferrer` from `./referral`).

`me.ts` POST `/quiz` — replace the `awarded` expression:

```ts
    const awarded = perfect
      ? await applyPoints(tx, { userId, delta: QUIZ_POINTS, reason: "QUIZ", key: `quiz:${userId}` })
      : false;
    if (awarded) await creditReferrer(tx, { friendId: userId, earned: QUIZ_POINTS, source: "QUIZ", sourceKey: `quiz:${userId}` });
```

`settle.ts` — collect shares in the stakes loop and credit them after it, ordered by friend id, so User-row locks keep one order:

```ts
      const earnings: { friendId: string; earned: number; stakeId: string }[] = [];
      for (const st of stakes) {
        // … unchanged up to applyPoints …
        const applied = await applyPoints(tx, { userId: st.userId, delta: p, reason: s.refund ? "REFUND" : "PAYOUT", key: `settle:${st.id}`, marketId: m.id });
        if (applied) paid += p;
        if (applied && !s.refund && p > st.amount) earnings.push({ friendId: st.userId, earned: p - st.amount, stakeId: st.id });
      }
      // Inviters' 10% of the winners' profit (lib/points/referral.ts); after the payouts, same user order.
      for (const e of earnings.sort((a, b) => a.friendId.localeCompare(b.friendId))) {
        await creditReferrer(tx, { friendId: e.friendId, earned: e.earned, source: "PAYOUT", sourceKey: `settle:${e.stakeId}`, marketId: m.id });
      }
```

- [ ] **Step 4:** `cd $WT/api && npx vitest run && npx tsc --noEmit` — all PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/points/checkin.ts api/src/lib/points/settle.ts api/src/lib/points/settle.test.ts api/src/routes/me.ts api/src/routes/me.test.ts
git commit -m "api(referral): доля пригласившему за чекин, квиз и выигрыш"
```

---

### Task 5: Referrer claim rules (pure)

**Files:**
- Create: `api/src/lib/referral/claim.ts`
- Test: `api/src/lib/referral/claim.test.ts`

- [ ] **Step 1: Failing test**

```ts
// api/src/lib/referral/claim.test.ts
import { describe, it, expect } from "vitest";
import { canLinkReferrer, REFERRAL_WINDOW_DAYS } from "./claim";

const now = new Date("2026-12-12T12:00:00Z");
const me = { id: "u2", referredById: null, createdAt: new Date("2026-12-12T11:00:00Z") };
const inviter = { id: "u1", bannedAt: null, referredById: null };

describe("canLinkReferrer", () => {
  it("links a new user to an existing inviter", () => {
    expect(canLinkReferrer(me, inviter, now)).toEqual({ ok: true });
  });
  it("refuses: unknown code, self, already linked, banned inviter, a cycle", () => {
    expect(canLinkReferrer(me, null, now)).toEqual({ ok: false, reason: "unknown" });
    expect(canLinkReferrer(me, { ...inviter, id: "u2" }, now)).toEqual({ ok: false, reason: "self" });
    expect(canLinkReferrer({ ...me, referredById: "u9" }, inviter, now)).toEqual({ ok: false, reason: "already" });
    expect(canLinkReferrer(me, { ...inviter, bannedAt: new Date() }, now)).toEqual({ ok: false, reason: "unknown" });
    expect(canLinkReferrer(me, { ...inviter, referredById: "u2" }, now)).toEqual({ ok: false, reason: "cycle" });
  });
  it("only within 7 days of registration", () => {
    const old = new Date(now.getTime() - (REFERRAL_WINDOW_DAYS * 86_400_000 + 1));
    expect(canLinkReferrer({ ...me, createdAt: old }, inviter, now)).toEqual({ ok: false, reason: "too_late" });
  });
});
```

- [ ] **Step 2:** run — FAIL.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/referral/claim.ts — may this user be linked to the inviter from their /r/<code> link?
export const REFERRAL_WINDOW_DAYS = 7;

export type ClaimUser = { id: string; referredById: string | null; createdAt: Date };
export type ClaimInviter = { id: string; bannedAt: Date | null; referredById: string | null };
export type ClaimResult = { ok: true } | { ok: false; reason: "unknown" | "self" | "already" | "cycle" | "too_late" };

/** A banned inviter reads as unknown: the link stops working, nothing tells the friend why. */
export function canLinkReferrer(me: ClaimUser, inviter: ClaimInviter | null, now: Date): ClaimResult {
  if (me.referredById) return { ok: false, reason: "already" };
  if (now.getTime() - me.createdAt.getTime() > REFERRAL_WINDOW_DAYS * 86_400_000) return { ok: false, reason: "too_late" };
  if (!inviter || inviter.bannedAt) return { ok: false, reason: "unknown" };
  if (inviter.id === me.id) return { ok: false, reason: "self" };
  if (inviter.referredById === me.id) return { ok: false, reason: "cycle" };
  return { ok: true };
}
```

- [ ] **Step 4:** run — PASS. **Step 5: Commit**

```bash
git add api/src/lib/referral/claim.ts api/src/lib/referral/claim.test.ts
git commit -m "api(referral): правила привязки пригласившего"
```

- [ ] **Step 6: The link code — failing test**

```ts
// api/src/lib/referral/code.test.ts
import { describe, it, expect } from "vitest";
import { isRefCode, newRefCode, REF_CODE_ALPHABET } from "./code";

describe("referral code", () => {
  it("is 8 chars of the alphabet, without look-alikes", () => {
    for (let i = 0; i < 200; i++) {
      const c = newRefCode();
      expect(c).toMatch(/^[a-z0-9]{8}$/);
      expect(isRefCode(c)).toBe(true);
    }
    expect(REF_CODE_ALPHABET).not.toMatch(/[0o1li]/);
  });
  it("isRefCode rejects anything else", () => {
    expect(isRefCode("k7f3m2ab")).toBe(true);
    expect(isRefCode("K7F3M2AB")).toBe(false);
    expect(isRefCode("short")).toBe(false);
    expect(isRefCode("k7f3m2a0")).toBe(false);
  });
});
```

- [ ] **Step 7:** run — FAIL. **Step 8: Implement**

```ts
// api/src/lib/referral/code.ts — the code of a referral link /r/<code> (stored in User.refCode).
import { randomInt } from "crypto";

/** a–z and 2–9 without the look-alikes 0 o 1 l i. */
export const REF_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const REF_CODE_LENGTH = 8;

export const newRefCode = (): string =>
  Array.from({ length: REF_CODE_LENGTH }, () => REF_CODE_ALPHABET[randomInt(REF_CODE_ALPHABET.length)]).join("");

const RE = new RegExp(`^[${REF_CODE_ALPHABET}]{${REF_CODE_LENGTH}}$`);
export const isRefCode = (s: string): boolean => RE.test(s);
```

- [ ] **Step 9:** run — PASS. **Step 10: Commit**

```bash
git add api/src/lib/referral/code.ts api/src/lib/referral/code.test.ts
git commit -m "api(referral): код реферальной ссылки"
```

---

### Task 6: Contracts for the tab

**Files:**
- Create: `api/src/contracts/activity.ts`
- Modify: `api/src/contracts/index.ts`, `web/src/types/api.ts`

- [ ] **Step 1: Schemas**

```ts
// api/src/contracts/activity.ts — /me/predictions, /me/referrals, /me/points/history, /me/referrer (routes/me-activity.ts).
import { z } from "zod";
import { marketSchema, myStakeSchema } from "./markets";

export const myMarketsSchema = z.object({
  markets: z.array(marketSchema).describe("Markets the user has a stake in, newest stake first (50)"),
  stakes: z.array(myStakeSchema).describe("The user's stakes in those markets"),
});

export const myReferralsSchema = z.object({
  code: z.string().describe("The link is /r/<code>"),
  count: z.int(),
  earned: z.int().describe("Sum of REFERRAL entries"),
  friends: z.array(z.object({ name: z.string().nullable(), image: z.string().nullable() })).describe("Up to 5, newest first"),
});

export const pointsReasonSchema = z.enum(["SIGNUP", "CHECKIN", "STAKE", "PAYOUT", "REFUND", "ADJUST", "SPEND", "QUIZ", "REFERRAL"]);

export const pointsHistoryEntrySchema = z.object({
  id: z.string(),
  delta: z.int(),
  reason: pointsReasonSchema,
  createdAt: z.string(),
  market: z.object({ slug: z.string(), question: z.string(), questionEn: z.string().nullable() }).nullable(),
  outcome: z.object({ label: z.string(), labelEn: z.string().nullable() }).nullable().describe("STAKE: the outcome staked on"),
  friend: z.object({ name: z.string().nullable() }).nullable().describe("REFERRAL: whose earning"),
  source: z.enum(["CHECKIN", "QUIZ", "PAYOUT"]).nullable().describe("REFERRAL: what the friend earned"),
});

export const pointsHistorySchema = z.object({
  entries: z.array(pointsHistoryEntrySchema),
  nextCursor: z.string().nullable(),
});

export const referrerClaimSchema = z.object({
  linked: z.boolean(),
  reason: z.enum(["unknown", "self", "already", "cycle", "too_late"]).nullable(),
});
```

- [ ] **Step 2: Register** in `contracts/index.ts`: `MyMarkets: myMarketsSchema, MyReferrals: myReferralsSchema, PointsHistory: pointsHistorySchema, PointsHistoryEntry: pointsHistoryEntrySchema, ReferrerClaim: referrerClaimSchema,` (import them from `./activity`). Export the five types from `web/src/types/api.ts` (alphabetical in the `export type { … } from "./contracts"` list).

- [ ] **Step 3:** `cd $WT/api && npm run contracts && npx vitest run src/contracts && npx tsc --noEmit` — PASS.

- [ ] **Step 4: Commit**

```bash
git add api/src/contracts/activity.ts api/src/contracts/index.ts web/src/types/contracts.d.ts web/src/types/api.ts
git commit -m "api(activity): контракты вкладки «Мои прогнозы»"
```

---

### Task 7: Router `me-activity` — history, my markets, referrals, claim

**Files:**
- Create: `api/src/routes/me-activity.ts`, `api/src/routes/me-activity.test.ts`
- Modify: `api/src/index.ts` (mount after the `/me` router: `app.use("/me", meActivityRouter)`)

- [ ] **Step 1: Failing tests.** Build the test harness exactly like `me.test.ts` (express app on port 0, `vi.mock("../lib/prisma")`, token signed with the same secret, `forgetUser`), mounting `app.use("/me", meActivityRouter)` and the real `errorHandler`. Tests (each with `"user.upsert": { id: "u1", role: "USER", bannedAt: null }` plus):

```ts
describe("GET /me/points/history", () => {
  it("describes entries: stake outcome, payout market, referral friend", async () => {
    const r = await call({
      "pointsEntry.findMany": [
        { id: "e3", delta: 1, reason: "REFERRAL", key: "ref:checkin:u2:2026-12-12", note: "CHECKIN", fromUserId: "u2", marketId: null, createdAt: new Date("2026-12-12T10:00:00Z") },
        { id: "e2", delta: 340, reason: "PAYOUT", key: "settle:s1", note: null, fromUserId: null, marketId: "m1", createdAt: new Date("2026-12-11T10:00:00Z") },
        { id: "e1", delta: -200, reason: "STAKE", key: "stake:req1", note: null, fromUserId: null, marketId: "m1", createdAt: new Date("2026-12-10T10:00:00Z") },
      ],
      "market.findMany": [{ id: "m1", slug: "wsop-me", question: "Кто выиграет?", questionEn: "Who wins?" }],
      "stake.findMany": [{ requestId: "req1", outcome: { label: "Негреану", labelEn: "Negreanu" } }],
      "user.findMany": [{ id: "u2", nickname: "nutsman", name: "Иван", avatarUrl: null, image: null }],
    }, "/me/points/history?limit=3");
    expect(r.status).toBe(200);
    const body = pointsHistorySchema.parse(r.body);
    expect(body.entries[0]).toMatchObject({ reason: "REFERRAL", friend: { name: "nutsman" }, source: "CHECKIN", market: null });
    expect(body.entries[1]).toMatchObject({ reason: "PAYOUT", market: { slug: "wsop-me" }, outcome: null });
    expect(body.entries[2]).toMatchObject({ reason: "STAKE", outcome: { label: "Негреану" } });
    expect(body.nextCursor).toBe("e1");
  });
  it("nextCursor is null on the last page", async () => {
    const r = await call({ "pointsEntry.findMany": [], "market.findMany": [], "stake.findMany": [], "user.findMany": [] }, "/me/points/history");
    expect(r.body).toEqual({ entries: [], nextCursor: null });
  });
});

describe("GET /me/predictions", () => {
  it("returns my markets as cards plus my stakes", async () => {
    // fixtures: "stake.findMany" (my stakes with market slug) and "market.findMany" (MARKET_SELECT rows) —
    // copy a market row from the existing markets.test.ts fixtures.
  });
});

describe("GET /me/referrals", () => {
  it("counts friends and sums REFERRAL points", async () => {
    const r = await call({
      "user.findUniqueOrThrow": { refCode: "k7f3m2ab" },
      "user.count": 4,
      "pointsEntry.aggregate": { _sum: { delta: 312 } },
      "user.findMany": [{ nickname: "nutsman", name: "Иван", avatarUrl: null, image: "https://g/1.jpg" }],
    }, "/me/referrals");
    expect(myReferralsSchema.parse(r.body)).toEqual({ code: "k7f3m2ab", count: 4, earned: 312, friends: [{ name: "nutsman", image: "https://g/1.jpg" }] });
  });
  it("creates the code on the first visit", async () => {
    let data: { refCode?: string } | undefined;
    const r = await call({
      "user.findUniqueOrThrow": { refCode: null },
      "user.updateMany": (a: { data: { refCode: string } }) => { data = a.data; return { count: 1 }; },
      "user.count": 0,
      "pointsEntry.aggregate": { _sum: { delta: null } },
      "user.findMany": [],
    }, "/me/referrals");
    expect(r.body.code).toMatch(/^[a-z0-9]{8}$/);
    expect(data?.refCode).toBe(r.body.code);
  });
});

describe("POST /me/referrer", () => {
  it("links a new user to the inviter by code", async () => {
    let data: unknown;
    const r = await call({
      "user.findUniqueOrThrow": { id: "u1", referredById: null, createdAt: new Date() },
      "user.findUnique": { id: "u9", bannedAt: null, referredById: null },
      "user.updateMany": (a: { data: unknown }) => { data = a.data; return { count: 1 }; },
    }, "/me/referrer", "POST", true, { code: "k7f3m2ab" });
    expect(r.body).toEqual({ linked: true, reason: null });
    expect(data).toMatchObject({ referredById: "u9" });
  });
  it("answers why it did not link", async () => {
    const r = await call({
      "user.findUniqueOrThrow": { id: "u1", referredById: null, createdAt: new Date() },
      "user.findUnique": null,
    }, "/me/referrer", "POST", true, { code: "zzzzzzzz" });
    expect(r.body).toEqual({ linked: false, reason: "unknown" });
  });
});
```

The fakePrisma `user.findUniqueOrThrow` fixture serves both `ensureRefCode` and the claim route; in the referrals tests give it `{ refCode: … }`, in the claim tests `{ id, referredById, createdAt }`. Write the `/me/predictions` test fully before implementing: take a market row shape from `api/src/routes/markets.test.ts` (it is `MARKET_SELECT` from `lib/points/market.ts`), assert `myMarketsSchema.parse(body)` succeeds, `markets[0].slug` equals the fixture slug and `stakes[0].market.slug` too.

- [ ] **Step 2:** run — FAIL (404s).

- [ ] **Step 3: Implement** `api/src/routes/me-activity.ts`:

```ts
// api/src/routes/me-activity.ts — tab «Мои прогнозы»: my markets, referrals, points history, referrer claim.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../lib/prisma";
import { asyncHandler } from "../lib/asyncHandler";
import { requireAuth, type AuthRequest } from "../middleware/auth";
import { sendError } from "../lib/httpError";
import { MARKET_SELECT, effectiveStatus, marketDto } from "../lib/points/market";
import { USER_FACE, publicUser } from "../lib/profile/public-user";
import { Prisma } from "../generated/prisma/client";
import { canLinkReferrer } from "../lib/referral/claim";
import { isRefCode, newRefCode } from "../lib/referral/code";

const router = Router();
router.use(requireAuth);

const REF_SOURCES = new Set(["CHECKIN", "QUIZ", "PAYOUT"]);

// GET /me/points/history?cursor=<entryId>&limit=20 — newest first
router.get("/points/history", asyncHandler(async (req: AuthRequest, res) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 50);
  const cursor = typeof req.query.cursor === "string" && req.query.cursor ? req.query.cursor : undefined;
  const rows = await prisma.pointsEntry.findMany({
    where: { userId: req.userId! },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    select: { id: true, delta: true, reason: true, key: true, note: true, fromUserId: true, marketId: true, createdAt: true },
  });
  const marketIds = [...new Set(rows.map((r) => r.marketId).filter((x): x is string => !!x))];
  const requestIds = rows.filter((r) => r.reason === "STAKE" && r.key.startsWith("stake:")).map((r) => r.key.slice("stake:".length));
  const friendIds = [...new Set(rows.map((r) => r.fromUserId).filter((x): x is string => !!x))];
  const [markets, stakes, friends] = await Promise.all([
    prisma.market.findMany({ where: { id: { in: marketIds } }, select: { id: true, slug: true, question: true, questionEn: true } }),
    prisma.stake.findMany({ where: { requestId: { in: requestIds } }, select: { requestId: true, outcome: { select: { label: true, labelEn: true } } } }),
    prisma.user.findMany({ where: { id: { in: friendIds } }, select: { id: true, ...USER_FACE } }),
  ]);
  const marketById = new Map(markets.map((m) => [m.id, { slug: m.slug, question: m.question, questionEn: m.questionEn }]));
  const outcomeByRequest = new Map(stakes.map((s) => [s.requestId, s.outcome]));
  const friendById = new Map(friends.map((f) => [f.id, { name: publicUser(f).name }]));
  res.json({
    entries: rows.map((r) => ({
      id: r.id,
      delta: r.delta,
      reason: r.reason,
      createdAt: r.createdAt.toISOString(),
      market: (r.marketId && marketById.get(r.marketId)) || null,
      outcome: r.reason === "STAKE" ? outcomeByRequest.get(r.key.slice("stake:".length)) ?? null : null,
      friend: r.reason === "REFERRAL" ? friendById.get(r.fromUserId ?? "") ?? { name: null } : null,
      source: r.reason === "REFERRAL" && r.note && REF_SOURCES.has(r.note) ? r.note : null,
    })),
    nextCursor: rows.length === limit ? rows[rows.length - 1].id : null,
  });
}));

// GET /me/predictions — markets I staked in (cards) + my stakes in them
router.get("/predictions", asyncHandler(async (req: AuthRequest, res) => {
  const now = new Date();
  const stakes = await prisma.stake.findMany({
    where: { userId: req.userId! },
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true, amount: true, payout: true, createdAt: true, marketId: true,
      outcome: { select: { id: true, label: true, labelEn: true } },
      market: { select: { slug: true, question: true, questionEn: true, status: true, closesAt: true } },
    },
  });
  const ids = [...new Set(stakes.map((s) => s.marketId))].slice(0, 50);
  const rows = await prisma.market.findMany({ where: { id: { in: ids } }, select: MARKET_SELECT });
  const order = new Map(ids.map((id, i) => [id, i]));
  rows.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  res.json({
    markets: rows.map((r) => marketDto(r, now)),
    stakes: stakes
      .filter((s) => order.has(s.marketId))
      .map(({ marketId: _m, ...s }) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        market: { ...s.market, status: effectiveStatus(s.market, now), closesAt: s.market.closesAt.toISOString() },
      })),
  });
}));

/** The user's link code; created on first use (a unique clash is retried with a new code). */
async function ensureRefCode(userId: string): Promise<string> {
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { refCode: true } });
  if (me.refCode) return me.refCode;
  for (let i = 0; i < 5; i++) {
    const code = newRefCode();
    try {
      const { count } = await prisma.user.updateMany({ where: { id: userId, refCode: null }, data: { refCode: code } });
      if (count) return code;
      // another request set it first
      return (await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { refCode: true } })).refCode!;
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")) throw e;
    }
  }
  throw new Error("ensureRefCode: no free code after 5 tries");
}

// GET /me/referrals — my link code, how many friends, points earned from them
router.get("/referrals", asyncHandler(async (req: AuthRequest, res) => {
  const userId = req.userId!;
  const code = await ensureRefCode(userId);
  const [count, sum, friends] = await Promise.all([
    prisma.user.count({ where: { referredById: userId } }),
    prisma.pointsEntry.aggregate({ where: { userId, reason: "REFERRAL" }, _sum: { delta: true } }),
    prisma.user.findMany({ where: { referredById: userId }, orderBy: { referredAt: "desc" }, take: 5, select: USER_FACE }),
  ]);
  res.json({ code, count, earned: sum._sum.delta ?? 0, friends: friends.map(publicUser) });
}));

const claimBody = z.object({ code: z.string().refine(isRefCode, "not a referral code") });

// POST /me/referrer {code} — link me to the inviter from the /r/<code> cookie (once, first 7 days)
router.post("/referrer", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = claimBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "code: referral code");
    return;
  }
  const userId = req.userId!;
  const now = new Date();
  const me = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { id: true, referredById: true, createdAt: true } });
  const inviter = await prisma.user.findUnique({
    where: { refCode: parsed.data.code },
    select: { id: true, bannedAt: true, referredById: true },
  });
  const check = canLinkReferrer(me, inviter, now);
  if (!check.ok) {
    res.json({ linked: false, reason: check.reason });
    return;
  }
  // referredById: null in the filter — two tabs claiming at once link once
  const { count } = await prisma.user.updateMany({ where: { id: userId, referredById: null }, data: { referredById: inviter!.id, referredAt: now } });
  res.json(count ? { linked: true, reason: null } : { linked: false, reason: "already" });
}));

export default router;
```

Check the real exports of `lib/points/market.ts` (`effectiveStatus` may live elsewhere — `me.ts` imports it; use the same import) and that `MARKET_SELECT` includes `id` (add `id: true` to the select passed here if it doesn't: `select: { ...MARKET_SELECT, id: true }`).

- [ ] **Step 4:** `cd $WT/api && npx vitest run && npx tsc --noEmit` — PASS.

- [ ] **Step 5: Commit**

```bash
git add api/src/routes/me-activity.ts api/src/routes/me-activity.test.ts api/src/index.ts
git commit -m "api(activity): история очков, мои рынки, рефералы, привязка"
```

---

### Task 8: `/r/<code>` and the claim after sign-in

**Files:**
- Create: `web/src/features/claim-referral/lib/ref-cookie.ts`, `.../lib/ref-cookie.test.ts`, `.../ui/referral-claim.tsx`, `.../index.ts`
- Create: `web/src/app/[locale]/r/[code]/route.ts`
- Modify: `web/src/app/[locale]/layout.tsx`

- [ ] **Step 1: Failing test**

```ts
// web/src/features/claim-referral/lib/ref-cookie.test.ts
import { describe, it, expect } from "vitest";
import { REF_COOKIE, readRefCookie, refCode } from "./ref-cookie";

describe("ref cookie", () => {
  it("accepts only code-shaped values", () => {
    expect(refCode("K7F3M2AB")).toBe("k7f3m2ab");
    expect(refCode("x")).toBeNull();
    expect(refCode("<script>")).toBeNull();
  });
  it("reads the value from document.cookie text", () => {
    expect(readRefCookie(`a=1; ${REF_COOKIE}=k7f3m2ab; b=2`)).toBe("k7f3m2ab");
    expect(readRefCookie("a=1")).toBeNull();
  });
});
```

- [ ] **Step 2:** run — FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/features/claim-referral/lib/ref-cookie.ts — the /r/<code> cookie (set by app/[locale]/r/[code]/route.ts).
export const REF_COOKIE = "pl_ref";
export const REF_COOKIE_DAYS = 30;

/** Lower-cased code or null when it can't be one (shape of api/src/lib/referral/code.ts; the API checks it again). */
export const refCode = (raw: string): string | null => {
  const v = raw.trim().toLowerCase();
  return /^[a-z0-9]{8}$/.test(v) ? v : null;
};

export const readRefCookie = (cookie: string): string | null => {
  const hit = cookie.split(";").map((c) => c.trim()).find((c) => c.startsWith(`${REF_COOKIE}=`));
  return hit ? refCode(decodeURIComponent(hit.slice(REF_COOKIE.length + 1))) : null;
};
```

```ts
// web/src/app/[locale]/r/[code]/route.ts — referral link: remember who invited, then show the predictions.
import { NextResponse, type NextRequest } from "next/server";
import { REF_COOKIE, REF_COOKIE_DAYS, refCode } from "@/features/claim-referral";

type Ctx = { params: Promise<{ locale: string; code: string }> };

export async function GET(req: NextRequest, { params }: Ctx) {
  const { locale, code } = await params;
  const target = new URL(locale === "en" ? "/en/predictions" : "/predictions", req.url);
  const res = NextResponse.redirect(target);
  const ref = refCode(code);
  if (ref && !req.cookies.get(REF_COOKIE)) {
    res.cookies.set(REF_COOKIE, ref, { maxAge: REF_COOKIE_DAYS * 86_400, path: "/", sameSite: "lax" });
  }
  return res;
}
```
(the first link a visitor opened wins: an existing cookie is not overwritten). Check `web/src/middleware.ts`'s matcher lets `/r/...` reach the `[locale]` tree (it rewrites `/r/x` to `/ru/r/x` with `localePrefix: "as-needed"`); `curl -sI localhost:3000/r/k7f3m2ab` must answer 307 to `/predictions` with `set-cookie: pl_ref=k7f3m2ab`.

```tsx
// web/src/features/claim-referral/ui/referral-claim.tsx
"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { ReferrerClaim } from "@/types/api";
import { REF_COOKIE, readRefCookie } from "../lib/ref-cookie";

/** Mounted once in the layout: after sign-in, sends the /r/<code> cookie to the API once and drops it. */
export const ReferralClaim = () => {
  const { status } = useSession();
  const token = useAccessToken();
  const sent = useRef(false);
  useEffect(() => {
    if (status !== "authenticated" || !token || sent.current) return;
    const code = readRefCookie(document.cookie);
    if (!code) return;
    sent.current = true;
    const drop = () => { document.cookie = `${REF_COOKIE}=; Max-Age=0; path=/`; };
    apiFetchWithError<ReferrerClaim>("/me/referrer", token, { method: "POST", body: JSON.stringify({ code }) }).then(drop, drop);
  }, [status, token]);
  return null;
};
```

```ts
// web/src/features/claim-referral/index.ts
export { ReferralClaim } from "./ui/referral-claim";
export { REF_COOKIE, REF_COOKIE_DAYS, refCode } from "./lib/ref-cookie";
```

In `web/src/app/[locale]/layout.tsx`, render `<ReferralClaim />` inside `<Providers>` (next to the header), import from `@/features/claim-referral`.

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/features/claim-referral && npx eslint src/features/claim-referral "src/app/[locale]" && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/features/claim-referral "web/src/app/[locale]/r" "web/src/app/[locale]/layout.tsx"
git commit -m "web(referral): ссылка /r/<код> и привязка после входа"
```

---

### Task 9: Feature `invite-friends` — the referral card

**Files:**
- Create: `web/src/features/invite-friends/api/use-my-referrals.ts`, `lib/share-links.ts`, `lib/share-links.test.ts`, `ui/invite-card.tsx`, `index.ts`

- [ ] **Step 1: Failing test**

```ts
// web/src/features/invite-friends/lib/share-links.test.ts
import { describe, it, expect } from "vitest";
import { referralUrl, shareLinks } from "./share-links";

describe("referral links", () => {
  it("builds the link on the site", () => {
    expect(referralUrl("k7f3m2ab", "https://pokerlife.ru")).toBe("https://pokerlife.ru/r/k7f3m2ab");
  });
  it("share intents carry the encoded link and text", () => {
    const s = shareLinks("https://pokerlife.ru/r/k7f3m2ab", "Прогнозы на покер");
    expect(s.telegram).toBe("https://t.me/share/url?url=https%3A%2F%2Fpokerlife.ru%2Fr%2Fk7f3m2ab&text=%D0%9F%D1%80%D0%BE%D0%B3%D0%BD%D0%BE%D0%B7%D1%8B%20%D0%BD%D0%B0%20%D0%BF%D0%BE%D0%BA%D0%B5%D1%80");
    expect(s.x).toContain("https://x.com/intent/post?text=");
    expect(s.whatsapp).toContain("https://wa.me/?text=");
    expect(decodeURIComponent(s.whatsapp)).toContain("https://pokerlife.ru/r/k7f3m2ab");
  });
});
```

- [ ] **Step 2:** run — FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/features/invite-friends/lib/share-links.ts
export const referralUrl = (code: string, site: string) => `${site}/r/${code}`;

export const shareLinks = (url: string, text: string) => {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(text);
  return {
    telegram: `https://t.me/share/url?url=${u}&text=${t}`,
    x: `https://x.com/intent/post?text=${t}&url=${u}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
  };
};
```

```ts
// web/src/features/invite-friends/api/use-my-referrals.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyReferrals } from "@/types/api";

export const useMyReferrals = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ["me", "referrals"],
    queryFn: () => apiFetchWithError<MyReferrals>("/me/referrals", token, { cache: "no-store" }),
    enabled: !!token,
  });
};
```

The link field must `truncate`. The card (Doop: pink-tinted tile; eyebrow «Приглашай друзей», title «10% от очков друзей — тебе», body text, the link field (domain muted + nickname), full-width solid «Скопировать», «Поделиться:» + three round icon links, divider, avatar stack + «N друга» + coins «+312»):

```tsx
// web/src/features/invite-friends/ui/invite-card.tsx
"use client";

import { useState } from "react";
import { Coins } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/ui/avatar";
import { pill } from "@/components/ui/pill";
import { formatNumber } from "@/lib/format";
import { SITE_URL } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { useMyReferrals } from "../api/use-my-referrals";
import { referralUrl, shareLinks } from "../lib/share-links";
import { ShareIcons } from "./share-icons";

type InviteCardProps = { className?: string };

export const InviteCard = ({ className }: InviteCardProps) => {
  const t = useTranslations("me.invite");
  const { data } = useMyReferrals();
  const [copied, setCopied] = useState(false);
  const url = data ? referralUrl(data.code, SITE_URL) : null;

  return (
    <section className={cn("rounded-tile border border-brand/25 bg-linear-to-b from-brand/14 to-surface p-6", className)}>
      <span className="text-xs font-semibold uppercase tracking-[0.12em] text-brand">{t("eyebrow")}</span>
      <h2 className="mt-2 font-display text-2xl font-bold leading-tight tracking-tight">{t("title")}</h2>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t("text")}</p>
      {url ? (
        <>
          <div className="mt-5 truncate rounded-full border border-line bg-surface-2 px-4 py-3 text-15">
            <span className="text-muted-foreground">{SITE_URL.replace(/^https?:\/\//, "")}/r/</span>
            {data!.code}
          </div>
          <button
            type="button"
            className={cn(pill({ tone: "solid" }), "mt-3 w-full")}
            onClick={() => navigator.clipboard.writeText(url).then(() => setCopied(true))}
          >
            {copied ? t("copied") : t("copy")}
          </button>
          <ShareIcons links={shareLinks(url, t("shareText"))} label={t("share")} />
        </>
      ) : (
        <div className="mt-5 h-[100px] animate-pulse rounded-2xl bg-surface-2" aria-hidden />
      )}
      {data && data.count > 0 && (
        <div className="mt-5 flex items-center gap-3 border-t border-line pt-5">
          <div className="flex -space-x-2.5">
            {data.friends.slice(0, 3).map((f, i) => (
              <Avatar key={i} src={f.image} name={f.name ?? ""} className="size-8 ring-2 ring-surface" />
            ))}
          </div>
          <span className="text-sm">{t("friends", { count: data.count })}</span>
          <span className="ml-auto inline-flex items-center gap-1.5 font-display text-lg font-bold">
            <Coins className="size-4 text-gold" aria-hidden />+{formatNumber(data.earned)}
          </span>
        </div>
      )}
    </section>
  );
};
```

Create `ui/share-icons.tsx` with three 36px round links (`target="_blank" rel="noopener noreferrer"`, aria-label per network) using the brand icons the project already has — `grep -rn "Telegram\|telegram" web/src/components/ui web/src/components/icons* | head` to find the existing Telegram/X icon components and use them; for WhatsApp, if no icon exists, use lucide `MessageCircle`. Check `formatNumber`'s real signature in `web/src/lib/format.ts` and the gold color token name used by `points-chip.tsx` (replace `text-gold` with it).

```ts
// web/src/features/invite-friends/index.ts
export { InviteCard } from "./ui/invite-card";
export { useMyReferrals } from "./api/use-my-referrals";
```

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/features/invite-friends && npx eslint src/features/invite-friends && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/features/invite-friends
git commit -m "web(invite-friends): карточка реферальной ссылки"
```

---

### Task 10: Widget `points-history`

**Files:**
- Create: `web/src/widgets/points-history/api/use-points-history.ts`, `lib/entry-text.ts`, `lib/entry-text.test.ts`, `ui/points-history.tsx`, `index.ts`

- [ ] **Step 1: Failing test** — the title/subtitle of an entry as i18n keys + values (so the component stays dumb):

```ts
// web/src/widgets/points-history/lib/entry-text.test.ts
import { describe, it, expect } from "vitest";
import type { PointsHistoryEntry } from "@/types/api";
import { entryText } from "./entry-text";

const e = (x: Partial<PointsHistoryEntry>): PointsHistoryEntry => ({
  id: "1", delta: 10, reason: "CHECKIN", createdAt: "2026-12-12T10:00:00Z", market: null, outcome: null, friend: null, source: null, ...x,
});
const market = { slug: "m", question: "Кто выиграет?", questionEn: "Who wins?" };

describe("entryText", () => {
  it("check-in and quiz", () => {
    expect(entryText(e({}), "ru")).toEqual({ title: ["checkin"], sub: null });
    expect(entryText(e({ reason: "QUIZ" }), "ru")).toEqual({ title: ["quiz"], sub: null });
  });
  it("stake shows the outcome, payout and refund the question", () => {
    expect(entryText(e({ reason: "STAKE", delta: -200, market, outcome: { label: "Негреану", labelEn: "Negreanu" } }), "en"))
      .toEqual({ title: ["stake", { outcome: "Negreanu" }], sub: "Who wins?" });
    expect(entryText(e({ reason: "PAYOUT", market }), "ru")).toEqual({ title: ["payout"], sub: "Кто выиграет?" });
    expect(entryText(e({ reason: "REFUND", market }), "ru")).toEqual({ title: ["refund"], sub: "Кто выиграет?" });
  });
  it("referral names the friend and the source", () => {
    expect(entryText(e({ reason: "REFERRAL", delta: 34, friend: { name: "nutsman" }, source: "PAYOUT" }), "ru"))
      .toEqual({ title: ["referral", { name: "nutsman" }], sub: ["refSource.PAYOUT"] });
    expect(entryText(e({ reason: "REFERRAL", friend: { name: null }, source: "CHECKIN" }), "ru"))
      .toEqual({ title: ["referralAnon"], sub: ["refSource.CHECKIN"] });
  });
  it("signup, adjust, spend", () => {
    expect(entryText(e({ reason: "SIGNUP" }), "ru").title).toEqual(["signup"]);
    expect(entryText(e({ reason: "ADJUST" }), "ru").title).toEqual(["adjust"]);
    expect(entryText(e({ reason: "SPEND" }), "ru").title).toEqual(["spend"]);
  });
});
```

- [ ] **Step 2:** run — FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/widgets/points-history/lib/entry-text.ts — what a ledger row says (keys of the "me.history" namespace).
import type { PointsHistoryEntry } from "@/types/api";

type Key = [string] | [string, Record<string, string>];
/** sub: plain text (a market question) or an i18n key. */
export type EntryText = { title: Key; sub: string | [string] | null };

const pick = (ru: string, en: string | null, locale: string) => (locale === "en" && en ? en : ru);

export const entryText = (e: PointsHistoryEntry, locale: string): EntryText => {
  const question = e.market ? pick(e.market.question, e.market.questionEn, locale) : null;
  switch (e.reason) {
    case "STAKE":
      return { title: e.outcome ? ["stake", { outcome: pick(e.outcome.label, e.outcome.labelEn, locale) }] : ["stakePlain"], sub: question };
    case "PAYOUT":
      return { title: ["payout"], sub: question };
    case "REFUND":
      return { title: ["refund"], sub: question };
    case "REFERRAL":
      return {
        title: e.friend?.name ? ["referral", { name: e.friend.name }] : ["referralAnon"],
        sub: e.source ? [`refSource.${e.source}`] : null,
      };
    case "CHECKIN":
      return { title: ["checkin"], sub: null };
    case "QUIZ":
      return { title: ["quiz"], sub: null };
    case "SIGNUP":
      return { title: ["signup"], sub: null };
    case "SPEND":
      return { title: ["spend"], sub: null };
    default:
      return { title: ["adjust"], sub: null };
  }
};
```

```ts
// web/src/widgets/points-history/api/use-points-history.ts
"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { PointsHistory } from "@/types/api";

export const usePointsHistory = (pageSize = 6) => {
  const token = useAccessToken();
  return useInfiniteQuery({
    queryKey: ["me", "points-history", pageSize],
    queryFn: ({ pageParam }) =>
      apiFetchWithError<PointsHistory>(`/me/points/history?limit=${pageSize}${pageParam ? `&cursor=${pageParam}` : ""}`, token, { cache: "no-store" }),
    initialPageParam: "",
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: !!token,
  });
};
```

The list (Doop «История очков»: title + link «Вся история» on the right → here it loads the next page; rows: a dot (brand for +, muted for −), title, sub «<sub> · <relative date>», amount right-aligned in display font, + in brand, − muted; hairline between rows):

```tsx
// web/src/widgets/points-history/ui/points-history.tsx
"use client";

import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePointsHistory } from "../api/use-points-history";
import { entryText } from "../lib/entry-text";

type PointsHistoryProps = { className?: string };

export const PointsHistory = ({ className }: PointsHistoryProps) => {
  const t = useTranslations("me.history");
  const format = useFormatter();
  const locale = useLocale();
  const q = usePointsHistory();
  const entries = q.data?.pages.flatMap((p) => p.entries) ?? [];

  return (
    <Tile className={cn("p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold">{t("title")}</h2>
        {q.hasNextPage && (
          <button type="button" onClick={() => q.fetchNextPage()} disabled={q.isFetchingNextPage} className="cursor-pointer text-sm font-semibold text-brand disabled:opacity-60">
            {t("more")}
          </button>
        )}
      </div>
      {entries.length === 0 && !q.isLoading && <p className="mt-4 text-sm text-muted-foreground">{t("empty")}</p>}
      <ul className="mt-2">
        {entries.map((e) => {
          const text = entryText(e, locale);
          const sub = text.sub === null ? null : typeof text.sub === "string" ? text.sub : t(text.sub[0]);
          const when = format.relativeTime(new Date(e.createdAt));
          return (
            <li key={e.id} className="flex items-center gap-3 border-b border-line py-3.5 last:border-0">
              <span className={cn("size-2 shrink-0 rounded-full", e.delta > 0 ? "bg-brand" : "bg-muted-foreground/60")} aria-hidden />
              <div className="min-w-0 flex-1">
                <div className="truncate text-15 font-semibold">{t(text.title[0], text.title[1])}</div>
                <div className="truncate text-xs text-muted-foreground">{sub ? `${sub} · ${when}` : when}</div>
              </div>
              <span className={cn("shrink-0 font-display text-lg font-bold", e.delta > 0 ? "text-brand" : "text-muted-foreground")}>
                {e.delta > 0 ? "+" : "−"}
                {formatNumber(Math.abs(e.delta))}
              </span>
            </li>
          );
        })}
      </ul>
    </Tile>
  );
};
```

```ts
// web/src/widgets/points-history/index.ts
export { PointsHistory } from "./ui/points-history";
```

- [ ] **Step 4:** `npx vitest run src/widgets/points-history && npx eslint src/widgets/points-history && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/points-history
git commit -m "web(points-history): история очков"
```

---

### Task 11: Widget `my-predictions`, tab and page

**Files:**
- Create: `web/src/widgets/my-predictions/api/use-my-markets.ts`, `lib/stats.ts`, `lib/stats.test.ts`, `ui/stat-tiles.tsx`, `ui/market-groups.tsx`, `ui/my-predictions.tsx`, `index.ts`
- Modify: `web/src/widgets/me-tabs/lib/tabs.ts`, `web/src/widgets/me-tabs/lib/tabs.test.ts`
- Create: `web/src/app/[locale]/me/predictions/page.tsx`

- [ ] **Step 1: Failing tests**

```ts
// web/src/widgets/my-predictions/lib/stats.test.ts
import { describe, it, expect } from "vitest";
import type { Market, MyStake } from "@/types/api";
import { predictionStats, splitMarkets } from "./stats";

const m = (slug: string, status: Market["status"], winnerId: string | null = null) => ({ slug, status, winnerId }) as Market;
const s = (slug: string, outcomeId: string, amount: number, payout: number | null) =>
  ({ id: `${slug}-${outcomeId}`, amount, payout, outcome: { id: outcomeId }, market: { slug } }) as unknown as MyStake;

describe("splitMarkets", () => {
  it("open + waiting first, settled (resolved or void) second", () => {
    const r = splitMarkets([m("a", "OPEN"), m("b", "RESOLVED", "x"), m("c", "CLOSED"), m("d", "VOID")]);
    expect(r.active.map((x) => x.slug)).toEqual(["a", "c"]);
    expect(r.settled.map((x) => x.slug)).toEqual(["b", "d"]);
  });
});

describe("predictionStats", () => {
  it("counts guessed markets among resolved, waiting, open stakes and the profit", () => {
    const markets = [m("a", "OPEN"), m("b", "RESOLVED", "x"), m("c", "CLOSED"), m("d", "RESOLVED", "y"), m("e", "VOID")];
    const stakes = [s("a", "x", 100, null), s("a", "z", 200, null), s("b", "x", 150, 490), s("c", "x", 50, null), s("d", "x", 50, 0), s("e", "x", 30, 30)];
    expect(predictionStats(markets, stakes)).toEqual({ guessed: 1, resolved: 2, waiting: 1, openMarkets: 2, profit: 290 });
  });
});
```

`profit` = Σ(payout − amount) over stakes of RESOLVED markets (490−150 + 0−50 = 290); VOID refunds don't count. `openMarkets` = markets OPEN or CLOSED (for «в N открытых прогнозах»).

Update `web/src/widgets/me-tabs/lib/tabs.test.ts`:

```ts
  it("has the predictions tab", () => {
    expect(ME_TABS.map((t) => t.id)).toEqual(["profile", "predictions"]);
    expect(activeTab("/me/predictions")).toBe("predictions");
  });
```

- [ ] **Step 2:** run — FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/widgets/my-predictions/lib/stats.ts
import type { Market, MyStake } from "@/types/api";

export const splitMarkets = (markets: Market[]) => ({
  active: markets.filter((m) => m.status === "OPEN" || m.status === "CLOSED"),
  settled: markets.filter((m) => m.status === "RESOLVED" || m.status === "VOID"),
});

export type PredictionStats = { guessed: number; resolved: number; waiting: number; openMarkets: number; profit: number };

export const predictionStats = (markets: Market[], stakes: MyStake[]): PredictionStats => {
  const resolved = markets.filter((m) => m.status === "RESOLVED");
  const resolvedSlugs = new Set(resolved.map((m) => m.slug));
  const guessed = resolved.filter((m) => stakes.some((s) => s.market.slug === m.slug && s.outcome.id === m.winnerId)).length;
  const profit = stakes.filter((s) => resolvedSlugs.has(s.market.slug)).reduce((sum, s) => sum + (s.payout ?? 0) - s.amount, 0);
  return {
    guessed,
    resolved: resolved.length,
    waiting: markets.filter((m) => m.status === "CLOSED").length,
    openMarkets: markets.filter((m) => m.status === "OPEN" || m.status === "CLOSED").length,
    profit,
  };
};
```

`me-tabs/lib/tabs.ts`:

```ts
export type MeTab = { id: "profile"; href: "/me" } | { id: "predictions"; href: "/me/predictions" };

export const ME_TABS: MeTab[] = [
  { id: "profile", href: "/me" },
  { id: "predictions", href: "/me/predictions" },
];
```
(`activeTab` already picks the longest matching href.)

```ts
// web/src/widgets/my-predictions/api/use-my-markets.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyMarkets } from "@/types/api";

export const useMyMarkets = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ["me", "predictions"],
    queryFn: () => apiFetchWithError<MyMarkets>("/me/predictions", token, { cache: "no-store" }),
    enabled: !!token,
  });
};
```

Stat tiles (Doop: four equal tiles — «Баланс» value in brand + «место N в таблице лидеров»; «В игре» `inStakes` + «в N открытых прогнозах»; «Угадано» «G из R» + «ещё W ждёт результата»; «От рефералов» «+E» + «N друга · 10% их очков»). Use the existing `StatTile` from `web/src/components/ui/stat-tile.tsx` if its props fit (read it); otherwise `Tile` with the same inner markup:

```tsx
// web/src/widgets/my-predictions/ui/stat-tiles.tsx
"use client";

import { useTranslations } from "next-intl";
import { useMyPoints } from "@/hooks/use-points";
import { formatNumber } from "@/lib/format";
import { useMyReferrals } from "@/features/invite-friends";
import type { PredictionStats } from "../lib/stats";
import { Stat } from "./stat";

type StatTilesProps = { stats: PredictionStats };

export const StatTiles = ({ stats }: StatTilesProps) => {
  const t = useTranslations("me.predictions");
  const { data: points } = useMyPoints();
  const { data: refs } = useMyReferrals();
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-5">
      <Stat label={t("balance")} value={formatNumber(points?.points ?? 0)} accent sub={points?.rank ? t("rank", { rank: points.rank }) : t("noRank")} />
      <Stat label={t("inPlay")} value={formatNumber(points?.inStakes ?? 0)} sub={t("inOpen", { count: stats.openMarkets })} />
      <Stat label={t("guessed")} value={t("guessedValue", { won: stats.guessed, total: stats.resolved })} sub={t("waiting", { count: stats.waiting })} />
      <Stat label={t("fromReferrals")} value={`+${formatNumber(refs?.earned ?? 0)}`} sub={t("friends", { count: refs?.count ?? 0 })} />
    </div>
  );
};
```
with `ui/stat.tsx`:

```tsx
// web/src/widgets/my-predictions/ui/stat.tsx
import { Tile } from "@/components/ui/tile";
import { cn } from "@/lib/utils";

type StatProps = { label: string; value: string; sub: string; accent?: boolean };

export const Stat = ({ label, value, sub, accent }: StatProps) => (
  <Tile className="p-5">
    <div className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</div>
    <div className={cn("mt-1.5 font-display text-[26px] font-bold leading-none md:text-[32px]", accent && "text-brand")}>{value}</div>
    <div className="mt-2 truncate text-xs text-muted-foreground">{sub}</div>
  </Tile>
);
```

Market groups (Doop: section heading «Открытые и ждут результата» + link «Все рынки» → `/predictions`; two-column grid of `MarketCard` with `mine`; «Рассчитанные» + right caption «+340 за всё время» (profit, sign-aware); empty state text with a link to `/predictions`):

```tsx
// web/src/widgets/my-predictions/ui/market-groups.tsx
"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { MarketCard } from "@/components/predictions/market-card";
import { formatNumber } from "@/lib/format";
import type { Market, MyStake } from "@/types/api";

type GroupProps = { title: string; aside?: React.ReactNode; markets: Market[]; stakes: MyStake[] };

const Group = ({ title, aside, markets, stakes }: GroupProps) => (
  <section>
    <div className="mb-4 flex items-baseline justify-between gap-3">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      {aside}
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      {markets.map((m) => (
        <MarketCard key={m.slug} market={m} mine={stakes.filter((s) => s.market.slug === m.slug)} limit={2} />
      ))}
    </div>
  </section>
);

type MarketGroupsProps = { active: Market[]; settled: Market[]; stakes: MyStake[]; profit: number };

export const MarketGroups = ({ active, settled, stakes, profit }: MarketGroupsProps) => {
  const t = useTranslations("me.predictions");
  if (active.length === 0 && settled.length === 0) {
    return (
      <p className="text-muted-foreground">
        {t("empty")}{" "}
        <Link href="/predictions" className="font-semibold text-brand">{t("toMarkets")}</Link>
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-10">
      {active.length > 0 && (
        <Group title={t("active")} markets={active} stakes={stakes} aside={<Link href="/predictions" className="text-sm font-semibold text-brand">{t("allMarkets")}</Link>} />
      )}
      {settled.length > 0 && (
        <Group title={t("settled")} markets={settled} stakes={stakes} aside={<span className="text-sm text-muted-foreground">{t("profit", { points: `${profit >= 0 ? "+" : "−"}${formatNumber(Math.abs(profit))}` })}</span>} />
      )}
    </div>
  );
};
```

The whole tab (Doop desktop: stats row full width; below, `minmax(0,1fr) 352px` grid — markets left, invite card + history right; mobile: stats 2×2, invite card, markets, history):

```tsx
// web/src/widgets/my-predictions/ui/my-predictions.tsx
"use client";

import { InviteCard } from "@/features/invite-friends";
import { PointsHistory } from "@/widgets/points-history";
import { useMyMarkets } from "../api/use-my-markets";
import { predictionStats, splitMarkets } from "../lib/stats";
import { MarketGroups } from "./market-groups";
import { StatTiles } from "./stat-tiles";

export const MyPredictions = () => {
  const { data } = useMyMarkets();
  const markets = data?.markets ?? [];
  const stakes = data?.stakes ?? [];
  const { active, settled } = splitMarkets(markets);
  const stats = predictionStats(markets, stakes);
  return (
    <div className="flex flex-col gap-8">
      <StatTiles stats={stats} />
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_352px]">
        <div className="order-2 lg:order-1">
          <MarketGroups active={active} settled={settled} stakes={stakes} profit={stats.profit} />
        </div>
        <div className="order-1 flex flex-col gap-5 lg:order-2">
          <InviteCard />
          <PointsHistory className="hidden lg:block" />
        </div>
        <PointsHistory className="order-3 lg:hidden" />
      </div>
    </div>
  );
};
```

**FSD note:** `my-predictions` must not import `@/widgets/points-history` (same layer). Instead compose them in the page: make `MyPredictions` take a `side` slot prop — `type MyPredictionsProps = { side: React.ReactNode; bottom: React.ReactNode }` — and render `{side}` where `<InviteCard />` + desktop history are, `{bottom}` for the mobile history. The page passes `<><InviteCard /><PointsHistory className="hidden lg:block" /></>` and `<PointsHistory className="lg:hidden" />`. `StatTiles` still uses `useMyReferrals` from `@/features/invite-friends` (widget → feature is allowed). Write the component that way, not as the sketch above.

```ts
// web/src/widgets/my-predictions/index.ts
export { MyPredictions } from "./ui/my-predictions";
```

```tsx
// web/src/app/[locale]/me/predictions/page.tsx
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { InviteCard } from "@/features/invite-friends";
import { MyPredictions } from "@/widgets/my-predictions";
import { PointsHistory } from "@/widgets/points-history";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("tabs.predictions"), robots: { index: false, follow: false } };
}

export default async function MyPredictionsPage({ params }: Props) {
  setRequestLocale((await params).locale);
  return (
    <MyPredictions
      side={
        <>
          <InviteCard />
          <PointsHistory className="hidden lg:block" />
        </>
      }
      bottom={<PointsHistory className="lg:hidden" />}
    />
  );
}
```

`useMyPoints` and `formatNumber`: read `web/src/hooks/use-points.ts` and `web/src/lib/format.ts` for exact names/signatures.

- [ ] **Step 4:** `cd $WT/web && npx vitest run src/widgets && npx eslint src/widgets "src/app/[locale]/me" && npx tsc --noEmit` — clean.

- [ ] **Step 5: Commit**

```bash
git add web/src/widgets/my-predictions web/src/widgets/me-tabs "web/src/app/[locale]/me/predictions"
git commit -m "web(me): вкладка «Мои прогнозы»"
```

---

### Task 11b: Tab badge — `GET /me/counts`

**Files:**
- Modify: `api/src/contracts/activity.ts`, `api/src/contracts/index.ts`, `web/src/types/api.ts`
- Modify: `api/src/routes/me-activity.ts`, `api/src/routes/me-activity.test.ts`
- Create: `web/src/entities/viewer/api/use-my-counts.ts`; modify `web/src/entities/viewer/index.ts`
- Modify: `web/src/widgets/me-tabs/lib/tabs.ts`, `web/src/widgets/me-tabs/ui/me-tabs.tsx`

- [ ] **Step 1: Contract** — in `activity.ts`:

```ts
export const myCountsSchema = z.object({
  predictions: z.int().describe("Markets with my stake that are OPEN or CLOSED (no result yet)"),
});
```
register `MyCounts: myCountsSchema`, export `MyCounts` from `web/src/types/api.ts`, `npm run contracts`.

- [ ] **Step 2: Failing test** in `me-activity.test.ts`:

```ts
describe("GET /me/counts", () => {
  it("counts my markets still waiting for a result", async () => {
    let where: unknown;
    const r = await call({ "market.count": (a: { where: unknown }) => { where = a.where; return 3; } }, "/me/counts");
    expect(myCountsSchema.parse(r.body)).toEqual({ predictions: 3 });
    expect(JSON.stringify(where)).toContain('"userId":"u1"');
    expect(JSON.stringify(where)).toContain("OPEN");
  });
});
```

- [ ] **Step 3:** run — FAIL. **Step 4: Implement** in `me-activity.ts`:

```ts
// GET /me/counts — numbers for the /me tab badges
router.get("/counts", asyncHandler(async (req: AuthRequest, res) => {
  const predictions = await prisma.market.count({
    where: { status: { in: ["OPEN", "CLOSED"] }, stakes: { some: { userId: req.userId! } } },
  });
  res.json({ predictions });
}));
```
(an OPEN market past `closesAt` is still «ждёт результата» — counting OPEN and CLOSED is right without `effectiveStatus`).

- [ ] **Step 5: Web hook**

```ts
// web/src/entities/viewer/api/use-my-counts.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyCounts } from "@/types/api";

/** Badges of the /me tabs. */
export const useMyCounts = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: ["me", "counts"],
    queryFn: () => apiFetchWithError<MyCounts>("/me/counts", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 60_000,
  });
};
```
export `useMyCounts` from `entities/viewer/index.ts`.

- [ ] **Step 6: Badge in the tabs.** `tabs.ts`: add an optional `count` key to each tab — `{ id: "predictions", href: "/me/predictions", count: "predictions" }` with `count?: keyof MyCounts`. In `me-tabs.tsx`, `const { data: counts } = useMyCounts();` and after the label render, when `tab.count && counts?.[tab.count]`:

```tsx
<span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-bold", tab.id === current ? "bg-brand text-brand-foreground" : "bg-surface-2 text-muted-foreground")}>
  {counts[tab.count]}
</span>
```
(Doop: brand pill on the active tab, muted on the others). Zero → no badge. Update `tabs.test.ts` if the tab objects change shape.

- [ ] **Step 7:** `cd $WT/api && npx vitest run && npx tsc --noEmit`; `cd $WT/web && npx vitest run src/widgets/me-tabs src/entities/viewer && npx eslint src/widgets/me-tabs src/entities/viewer && npx tsc --noEmit` — clean.

- [ ] **Step 8: Commit**

```bash
git add api/src/contracts/activity.ts api/src/contracts/index.ts web/src/types/contracts.d.ts web/src/types/api.ts api/src/routes/me-activity.ts api/src/routes/me-activity.test.ts web/src/entities/viewer web/src/widgets/me-tabs
git commit -m "me: счётчик на вкладке «Мои прогнозы»"
```

Also invalidate `["me", "counts"]` after a stake is placed: in `web/src/hooks/use-points.ts` `usePlaceStake`'s `onSuccess`, add `qc.invalidateQueries({ queryKey: ["me", "counts"] })` (read the hook first; keep its existing invalidations).

---

### Task 12: Texts

**Files:** `web/messages/ru.json`, `web/messages/en.json` (insert as text, never re-serialize — it reorders numeric keys).

- [ ] **Step 1:** inside the `"me"` namespace add:

```json
"predictions": {
  "balance": "Баланс",
  "rank": "место {rank} в таблице лидеров",
  "noRank": "сделайте прогноз, чтобы попасть в таблицу",
  "inPlay": "В игре",
  "inOpen": "{count, plural, =0 {нет открытых прогнозов} one {в # открытом прогнозе} other {в # открытых прогнозах}}",
  "guessed": "Угадано",
  "guessedValue": "{won} из {total}",
  "waiting": "{count, plural, =0 {все рассчитаны} one {ещё # ждёт результата} few {ещё # ждут результата} other {ещё # ждут результата}}",
  "fromReferrals": "От рефералов",
  "friends": "{count, plural, =0 {пока без друзей} one {# друг · 10% его очков} few {# друга · 10% их очков} other {# друзей · 10% их очков}}",
  "active": "Открытые и ждут результата",
  "settled": "Рассчитанные",
  "allMarkets": "Все рынки",
  "profit": "{points} за всё время",
  "empty": "Вы ещё не делали прогнозов.",
  "toMarkets": "К прогнозам →"
},
"invite": {
  "eyebrow": "Приглашай друзей",
  "title": "10% от очков друзей — тебе",
  "text": "Друг входит по твоей ссылке, и ты получаешь 10% от всех очков, которые он зарабатывает: чекины и выигрыши. У друга ничего не списывается.",
  "copy": "Скопировать",
  "copied": "Ссылка скопирована",
  "share": "Поделиться:",
  "shareText": "Делаю прогнозы на покерные турниры на PokerLife — присоединяйся",
  "friends": "{count, plural, one {# друг} few {# друга} other {# друзей}}"
},
"history": {
  "title": "История очков",
  "more": "Показать ещё",
  "empty": "Пока ни одного движения очков.",
  "checkin": "Ежедневный чекин",
  "quiz": "Квиз: 10 из 10",
  "signup": "Бонус за регистрацию",
  "stake": "Прогноз: {outcome}",
  "stakePlain": "Прогноз",
  "payout": "Выигрыш прогноза",
  "refund": "Возврат: рынок аннулирован",
  "referral": "Реферал: {name}",
  "referralAnon": "Реферал",
  "adjust": "Корректировка",
  "spend": "Списание",
  "refSource": { "CHECKIN": "10% от чекина друга", "QUIZ": "10% от квиза друга", "PAYOUT": "10% от выигрыша друга" }
}
```
and `"predictions": "Мои прогнозы"` already exists in `me.tabs` (part 1).

`en.json`:

```json
"predictions": {
  "balance": "Balance",
  "rank": "#{rank} on the leaderboard",
  "noRank": "make a prediction to get ranked",
  "inPlay": "In play",
  "inOpen": "{count, plural, =0 {no open predictions} one {in # open prediction} other {in # open predictions}}",
  "guessed": "Guessed",
  "guessedValue": "{won} of {total}",
  "waiting": "{count, plural, =0 {all settled} one {# more awaiting the result} other {# more awaiting the result}}",
  "fromReferrals": "From referrals",
  "friends": "{count, plural, =0 {no friends yet} one {# friend · 10% of their points} other {# friends · 10% of their points}}",
  "active": "Open and awaiting results",
  "settled": "Settled",
  "allMarkets": "All markets",
  "profit": "{points} all time",
  "empty": "You haven't made any predictions yet.",
  "toMarkets": "Go to predictions →"
},
"invite": {
  "eyebrow": "Invite friends",
  "title": "10% of your friends' points — yours",
  "text": "A friend signs in with your link, and you get 10% of every point they earn: check-ins and wins. Nothing is taken from your friend.",
  "copy": "Copy",
  "copied": "Link copied",
  "share": "Share:",
  "shareText": "I'm predicting poker tournaments on PokerLife — join me",
  "friends": "{count, plural, one {# friend} other {# friends}}"
},
"history": {
  "title": "Points history",
  "more": "Show more",
  "empty": "No points activity yet.",
  "checkin": "Daily check-in",
  "quiz": "Quiz: 10 of 10",
  "signup": "Sign-up bonus",
  "stake": "Prediction: {outcome}",
  "stakePlain": "Prediction",
  "payout": "Prediction won",
  "refund": "Refund: market voided",
  "referral": "Referral: {name}",
  "referralAnon": "Referral",
  "adjust": "Adjustment",
  "spend": "Spent",
  "refSource": { "CHECKIN": "10% of a friend's check-in", "QUIZ": "10% of a friend's quiz", "PAYOUT": "10% of a friend's win" }
}
```

- [ ] **Step 2:** `node -e "for (const f of ['ru','en']) JSON.parse(require('fs').readFileSync('web/messages/'+f+'.json','utf8'))"` from `$WT` — no error; `cd web && npx vitest run && npx eslint src && npx tsc --noEmit` — clean.

- [ ] **Step 3: Commit**

```bash
git add web/messages/ru.json web/messages/en.json
git commit -m "web(me): тексты вкладки «Мои прогнозы»"
```

---

### Task 13: End-to-end check

- [ ] **Step 1:** `cd $WT/api && npx vitest run && npx tsc --noEmit`; `cd $WT/web && rm -rf .next && npx vitest run && npx eslint src && npx tsc --noEmit` — all green.
- [ ] **Step 2:** run api (another port if 4000 is taken: `PORT=4001`) and web (`NEXT_PUBLIC_API_URL=http://localhost:4001 npx next dev -p 3000`; add `--webpack` if `node_modules` is a symlink). Signed in, compare with Doop `THJcf6NqVG` (1280) and `fh5DI7q29Z` (390):
  - `/me/predictions`: tabs «Профиль / Мои прогнозы» with the badge (number of my markets waiting for a result), four tiles, my markets in two groups (or the empty text), the invite card with `…/r/<code>` and working «Скопировать», the history with «Показать ещё».
  - A 24-char friend's name («Александра Константинова») in the history and the leaderboard truncates on 390px; the page never scrolls sideways.
  - `curl -sI localhost:3000/r/<your code>` → 307 to `/predictions`, `set-cookie: pl_ref=…`.
  - In the local DB, create a second user (or use another Google account in a private window), open `/r/<code>` there, sign in → `User.referredById` is set; a check-in by that user adds `+1 Реферал: …` to the first user's history.
- [ ] **Step 3:** push `feat/my-profile-2` and open a PR **into `feat/my-profile-1`** while part 1 is unmerged (into `main` once it is): `https://github.com/alexlexan/pokerlife/compare/feat/my-profile-1...feat/my-profile-2?expand=1`.
