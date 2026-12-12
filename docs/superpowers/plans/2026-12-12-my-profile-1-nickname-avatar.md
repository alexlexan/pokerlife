# My Profile 1 — `/me`, nickname, avatar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in user gets a personal page `/me` (tab «Профиль») where they set a nickname and upload an avatar; the nickname and avatar replace the Google name and picture everywhere other people see the user.

**Architecture:** Roadmap — `docs/superpowers/plans/2026-12-12-my-profile-roadmap.md` (this is part 1 of 5). Design — Doop canvas «PokerLife — Redesign», section «07 Мой профиль», frames «Мой профиль — настройки (desktop)» `5Nm0RY-e6L` and «(mobile)» `A3lvJF_wnO`; only the left card «аватар + ник» is built here (accounts and notifications come in parts 4–5). API: three nullable `User` columns, pure rules in `api/src/lib/profile/`, routes `GET/PATCH /me/profile`, `PUT/DELETE /me/avatar` in `api/src/routes/me.ts`, one helper `publicUser()` used by every route that shows a user to others. Web follows Feature-Sliced Design (`web/AGENTS.md`, enforced by `web/eslint.config.mjs`): entity `viewer` (the signed-in user), features `edit-nickname` and `change-avatar`, widgets `profile-settings` and `me-tabs`, route `app/[locale]/me/`.

**Tech Stack:** Express 5 + Prisma 7 (Postgres), zod contracts → `web/src/types/contracts.d.ts`, vitest + `api/test/fakePrisma.ts`; Next.js 16 App Router, TanStack Query, next-intl, Tailwind v4, NextAuth v5.

**Decisions (keep them):**
- Nickname: trimmed and lower-cased, `a-z 0-9 _`, 3–20 chars, starts with a letter, not reserved, no profanity; unique (DB `@unique`). The first set is free; after that one change per 30 days (`User.nicknameChangedAt`).
- Public name = `nickname ?? publicName(name)`; public picture = `avatarUrl ?? image`. `resolveUser()` keeps refreshing `name`/`image` from Google — the custom fields are separate columns, so nothing is overwritten.
- Avatar: the browser crops to a square and resizes to 512×512 WebP before upload (no image library on the API). The API accepts `image/webp|jpeg|png` up to 1 MB as a raw body, checks the magic bytes, stores `avatars/<userId>/<uuid>.<ext>` on our S3/CDN. Without S3 env the route answers 503 (same as `/feedback`).
- `/me` is personal: `noindex`, and a guest sees a sign-in prompt instead of the page.
- Tabs «Мои прогнозы» and «Подписки» are added by parts 2 and 3; the tab list here is data (`ME_TABS`) so they only append an entry.

---

## Working directory and conventions

- Keep `main` checked out in `/Users/aleks/Documents/PokerLife` (newsroom runs use it). Work in a worktree:
  `git -C /Users/aleks/Documents/PokerLife worktree add ../PokerLife-me -b feat/my-profile-1 main` → `$WT=/Users/aleks/Documents/PokerLife-me`. Symlink `node_modules` of `api` and `web` from the main copy if you don't want to `npm ci`; never commit the symlinks.
- Stage files by name, never `git add -A`. Every commit ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Never push to `main`; open a PR from `feat/my-profile-1`.
- API tests: `cd $WT/api && npx vitest run <file>`; web tests: `cd $WT/web && npx vitest run <file>`; lint: `cd $WT/web && npx eslint <files>`; types: `npx tsc --noEmit` in `api` and `web`.
- Contracts: after changing `api/src/contracts/*`, run `cd $WT/api && npm run contracts` (writes `web/src/types/contracts.d.ts`; `contracts.test.ts` fails while it is stale).

## File structure

**API**
- Modify `api/prisma/schema.prisma` — `User.nickname`, `User.nicknameChangedAt`, `User.avatarUrl`.
- Create `api/prisma/migrations/<timestamp>_profile_nickname_avatar/migration.sql` (generated).
- Create `api/src/lib/profile/nickname.ts` (+ `nickname.test.ts`) — rules and the 30-day cooldown, pure.
- Create `api/src/lib/profile/public-user.ts` (+ `public-user.test.ts`) — `USER_FACE`, `publicUser()`.
- Create `api/src/lib/profile/avatar.ts` (+ `avatar.test.ts`) — `sniffImage()` by magic bytes, pure.
- Create `api/src/contracts/profile.ts`; modify `api/src/contracts/index.ts` — `MyProfile`.
- Modify `api/src/routes/me.ts` (+ `me.test.ts`) — `GET/PATCH /me/profile`, `PUT/DELETE /me/avatar`.
- Modify `api/src/routes/points.ts`, `api/src/routes/comments.ts`, `api/src/routes/markets.ts` — show `publicUser()`.

**Web (FSD)**
- `web/src/entities/viewer/` — `api/use-my-profile.ts`, `lib/nickname.ts` (+ test), `ui/viewer-avatar.tsx`, `index.ts`.
- `web/src/features/edit-nickname/` — `model/use-update-nickname.ts`, `lib/nickname-error.ts` (+ test), `ui/nickname-form.tsx`, `index.ts`.
- `web/src/features/change-avatar/` — `lib/square-crop.ts` (+ test), `lib/resize-avatar.ts`, `model/use-avatar.ts`, `ui/avatar-picker.tsx`, `index.ts`.
- `web/src/widgets/me-tabs/` — `lib/tabs.ts` (+ test), `ui/me-tabs.tsx`, `index.ts`.
- `web/src/widgets/profile-settings/` — `ui/profile-card.tsx`, `ui/profile-settings.tsx`, `index.ts`.
- `web/src/app/[locale]/me/layout.tsx`, `web/src/app/[locale]/me/page.tsx`.
- Modify `web/src/types/api.ts` (export `MyProfile`), `web/messages/ru.json`, `web/messages/en.json` (namespace `me`).
- Modify legacy `web/src/components/header.tsx`, `web/src/components/mobile-menu.tsx`, `web/src/components/auth-button.tsx` — avatar = `ViewerAvatar`, links to `/me`.

---

### Task 1: Schema — nickname and avatar columns

**Files:**
- Modify: `api/prisma/schema.prisma` (model `User`)
- Create: `api/prisma/migrations/<timestamp>_profile_nickname_avatar/migration.sql`

- [ ] **Step 1: Add the columns** — in `model User`, after `image String?`:

```prisma
  /// Chosen on /me, shown instead of the Google name: lowercase a-z 0-9 _, 3–20, starts with a letter (lib/profile/nickname.ts).
  nickname          String?        @unique
  /// When the nickname last changed; the next change is allowed 30 days later (the first set is free).
  nicknameChangedAt DateTime?
  /// Avatar uploaded on /me (our CDN); null = the Google picture in `image`.
  avatarUrl         String?
```

- [ ] **Step 2: Generate the migration** (local dev DB must be up: `docker compose -f docker-compose.dev.yml up -d` from the repo root)

Run: `cd $WT/api && npx prisma migrate dev --name profile_nickname_avatar`
Expected: a new folder whose `migration.sql` is

```sql
-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "nickname" TEXT,
ADD COLUMN     "nicknameChangedAt" TIMESTAMP(3);

-- CreateIndex
CREATE UNIQUE INDEX "User_nickname_key" ON "User"("nickname");
```
and `src/generated/prisma` regenerated.

- [ ] **Step 3: Type-check**

Run: `cd $WT/api && npx tsc --noEmit` — Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/*_profile_nickname_avatar
git commit -m "api(profile): User.nickname, nicknameChangedAt, avatarUrl"
```

---

### Task 2: Nickname rules (pure)

**Files:**
- Create: `api/src/lib/profile/nickname.ts`
- Test: `api/src/lib/profile/nickname.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/profile/nickname.test.ts
import { describe, it, expect } from "vitest";
import { checkNickname, nicknameChangeAvailableAt, NICKNAME_COOLDOWN_DAYS } from "./nickname";

describe("checkNickname", () => {
  it("trims and lower-cases a good nickname", () => {
    expect(checkNickname("  PokerFox_7 ")).toEqual({ ok: true, nickname: "pokerfox_7" });
  });
  it("rejects too short and too long", () => {
    expect(checkNickname("ab")).toEqual({ ok: false, error: "too_short" });
    expect(checkNickname("a".repeat(21))).toEqual({ ok: false, error: "too_long" });
  });
  it("rejects characters outside a-z 0-9 _", () => {
    expect(checkNickname("покер")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker fox")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("poker.fox")).toEqual({ ok: false, error: "bad_chars" });
  });
  it("must start with a letter", () => {
    expect(checkNickname("7fox")).toEqual({ ok: false, error: "must_start_with_letter" });
    expect(checkNickname("_fox")).toEqual({ ok: false, error: "must_start_with_letter" });
  });
  it("rejects reserved names and anything starting with pokerlife", () => {
    expect(checkNickname("admin")).toEqual({ ok: false, error: "reserved" });
    expect(checkNickname("PokerLife_team")).toEqual({ ok: false, error: "reserved" });
  });
  it("rejects profanity", () => {
    expect(checkNickname("blyat")).toEqual({ ok: false, error: "profane" });
  });
});

describe("nicknameChangeAvailableAt", () => {
  const now = new Date("2026-12-12T12:00:00Z");
  it("is null when never changed (first set is free)", () => {
    expect(nicknameChangeAvailableAt(null, now)).toBeNull();
  });
  it("is the end of the cooldown while it runs", () => {
    const changed = new Date("2026-12-01T12:00:00Z");
    expect(nicknameChangeAvailableAt(changed, now)?.toISOString()).toBe("2026-12-31T12:00:00.000Z");
  });
  it("is null once the cooldown has passed", () => {
    const changed = new Date(now.getTime() - NICKNAME_COOLDOWN_DAYS * 86_400_000);
    expect(nicknameChangeAvailableAt(changed, now)).toBeNull();
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd $WT/api && npx vitest run src/lib/profile/nickname.test.ts`
Expected: FAIL — `Cannot find module './nickname'`.

- [ ] **Step 3: Check that the profanity list catches the test word**

Run: `cd $WT/api && node -e "require('ts-node/register/transpile-only'); console.log(require('./src/lib/profanity').isProfane('blyat'))"`
Expected: `true`. If it prints `false`, replace `blyat` in the test with any word for which `isProfane` returns `true` (the list lives in `src/lib/profanity.ts`; do not add words in this task).

- [ ] **Step 4: Implement**

```ts
// api/src/lib/profile/nickname.ts — nickname rules (shared with the web: web/src/entities/viewer/lib/nickname.ts).
import { isProfane } from "../profanity";

export const NICKNAME_MIN = 3;
export const NICKNAME_MAX = 20;
export const NICKNAME_COOLDOWN_DAYS = 30;

const RESERVED = new Set([
  "admin", "administrator", "moderator", "mod", "support", "root", "system", "editor", "anon", "anonymous", "me",
]);

export type NicknameError = "too_short" | "too_long" | "bad_chars" | "must_start_with_letter" | "reserved" | "profane";
export type NicknameCheck = { ok: true; nickname: string } | { ok: false; error: NicknameError };

/** Normalizes (trim, lower-case) and validates a nickname. */
export function checkNickname(raw: string): NicknameCheck {
  const v = raw.trim().toLowerCase();
  if (v.length < NICKNAME_MIN) return { ok: false, error: "too_short" };
  if (v.length > NICKNAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[a-z0-9_]+$/.test(v)) return { ok: false, error: "bad_chars" };
  if (!/^[a-z]/.test(v)) return { ok: false, error: "must_start_with_letter" };
  if (RESERVED.has(v) || v.startsWith("pokerlife")) return { ok: false, error: "reserved" };
  if (v.split("_").some((part) => part && isProfane(part)) || isProfane(v)) return { ok: false, error: "profane" };
  return { ok: true, nickname: v };
}

/** When the next change is allowed; null = allowed now (never changed, or the 30 days have passed). */
export function nicknameChangeAvailableAt(changedAt: Date | null, now: Date): Date | null {
  if (!changedAt) return null;
  const next = new Date(changedAt.getTime() + NICKNAME_COOLDOWN_DAYS * 86_400_000);
  return next > now ? next : null;
}
```

- [ ] **Step 5: Run the test**

Run: `cd $WT/api && npx vitest run src/lib/profile/nickname.test.ts` — Expected: PASS (9 tests).

- [ ] **Step 6: Commit**

```bash
git add api/src/lib/profile/nickname.ts api/src/lib/profile/nickname.test.ts
git commit -m "api(profile): правила ника и 30-дневная пауза"
```

---

### Task 3: `publicUser()` — the face other people see

**Files:**
- Create: `api/src/lib/profile/public-user.ts`
- Test: `api/src/lib/profile/public-user.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/profile/public-user.test.ts
import { describe, it, expect } from "vitest";
import { publicUser, USER_FACE } from "./public-user";

describe("publicUser", () => {
  it("prefers the nickname and the uploaded avatar", () => {
    expect(publicUser({ nickname: "pokerfox", name: "Иван Петров", avatarUrl: "https://cdn/a.webp", image: "https://g/p.jpg" }))
      .toEqual({ name: "pokerfox", image: "https://cdn/a.webp" });
  });
  it("falls back to the moderated Google name and picture", () => {
    expect(publicUser({ nickname: null, name: "Иван Петров", avatarUrl: null, image: "https://g/p.jpg" }))
      .toEqual({ name: "Иван Петров", image: "https://g/p.jpg" });
  });
  it("hides an advertising Google name", () => {
    expect(publicUser({ nickname: null, name: "Промокод t.me/bonus", avatarUrl: null, image: null }).name).toBeNull();
  });
  it("selects exactly the four columns it reads", () => {
    expect(USER_FACE).toEqual({ nickname: true, name: true, avatarUrl: true, image: true });
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd $WT/api && npx vitest run src/lib/profile/public-user.test.ts` — Expected: FAIL, module not found.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/profile/public-user.ts — how a user appears to others: nickname/avatar from /me, else Google's.
import { publicName } from "../moderation";

/** Prisma `select` for the columns publicUser() reads. */
export const USER_FACE = { nickname: true, name: true, avatarUrl: true, image: true } as const;

export type UserFace = { nickname: string | null; name: string | null; avatarUrl: string | null; image: string | null };

export function publicUser(u: UserFace): { name: string | null; image: string | null } {
  return { name: u.nickname ?? publicName(u.name), image: u.avatarUrl ?? u.image };
}
```

- [ ] **Step 4: Run the test** — Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/profile/public-user.ts api/src/lib/profile/public-user.test.ts
git commit -m "api(profile): publicUser — ник и аватар вместо данных Google"
```

---

### Task 4: Show `publicUser()` in comments, leaderboard and market stakes

**Files:**
- Modify: `api/src/routes/comments.ts:27` and `:48`
- Modify: `api/src/routes/points.ts:13`
- Modify: `api/src/routes/markets.ts:37` and `:47`
- Test: existing `api/src/routes/comments.test.ts`, `api/src/routes/markets.test.ts`; new `api/src/routes/points.test.ts`

- [ ] **Step 1: Write the failing test for the leaderboard**

```ts
// api/src/routes/points.test.ts
import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import pointsRouter from "./points";
import { fakePrisma } from "../../test/fakePrisma";
import { leaderboardSchema } from "../contracts/markets";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/points", pointsRouter);
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe("GET /points/leaderboard", () => {
  it("shows the nickname and uploaded avatar instead of the Google ones", async () => {
    h.db = fakePrisma({
      "user.findMany": [
        { nickname: "pokerfox", name: "Иван Петров", avatarUrl: "https://cdn/a.webp", image: "https://g/1.jpg", points: 900 },
        { nickname: null, name: "Анна", avatarUrl: null, image: "https://g/2.jpg", points: 500 },
      ],
    });
    const body = leaderboardSchema.parse(await (await fetch(`${base}/points/leaderboard`)).json());
    expect(body.leaders).toEqual([
      { rank: 1, name: "pokerfox", image: "https://cdn/a.webp", points: 900 },
      { rank: 2, name: "Анна", image: "https://g/2.jpg", points: 500 },
    ]);
  });
});
```

- [ ] **Step 2: Run it to see it fail**

Run: `cd $WT/api && npx vitest run src/routes/points.test.ts`
Expected: FAIL — the route selects only `name, image, points` and returns the Google name.

- [ ] **Step 3: Change `api/src/routes/points.ts`** — replace the `select` and the mapping:

```ts
import { USER_FACE, publicUser } from "../lib/profile/public-user";
// …
    select: { ...USER_FACE, points: true },
  });
  res.json({ leaders: users.map((u, i) => ({ rank: i + 1, ...publicUser(u), points: u.points })) });
```

- [ ] **Step 4: Change `api/src/routes/comments.ts`** — line 27 and line 48:

```ts
import { USER_FACE, publicUser } from "../lib/profile/public-user";
// line 27:
  user: { select: { id: true, ...USER_FACE, playerId: true } },
// line 48:
    user: { id: c.user.id, ...publicUser(c.user) },
```
Remove the now unused `publicName` import from `comments.ts` only if nothing else in the file uses it (line 64 selects `name` for mentions — leave that query as it is).

- [ ] **Step 5: Change `api/src/routes/markets.ts`** — line 37 select and line 47 mapping:

```ts
import { USER_FACE, publicUser } from "../lib/profile/public-user";
// line 37, inside stakes.select:
user: { select: USER_FACE }
// line 47:
recent: stakes.map((s) => ({ outcomeId: s.outcomeId, amount: s.amount, createdAt: s.createdAt.toISOString(), user: s.user ? publicUser(s.user) : null })),
```

- [ ] **Step 6: Update fixtures of existing tests** — in `comments.test.ts` and `markets.test.ts` every fixture `user: { … name, image … }` needs `nickname: null, avatarUrl: null` (fakePrisma throws `fixture row has no "nickname"` otherwise). Add one assertion to `comments.test.ts`'s list test: a fixture user with `nickname: "pokerfox"` comes back as `name: "pokerfox"`.

- [ ] **Step 7: Run the three suites**

Run: `cd $WT/api && npx vitest run src/routes/points.test.ts src/routes/comments.test.ts src/routes/markets.test.ts`
Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add api/src/routes/points.ts api/src/routes/points.test.ts api/src/routes/comments.ts api/src/routes/comments.test.ts api/src/routes/markets.ts api/src/routes/markets.test.ts
git commit -m "api(profile): ник и аватар в комментариях, лидерах и ставках"
```

---

### Task 5: Contract `MyProfile`

**Files:**
- Create: `api/src/contracts/profile.ts`
- Modify: `api/src/contracts/index.ts`, `web/src/types/api.ts`

- [ ] **Step 1: Create the schema**

```ts
// api/src/contracts/profile.ts — the signed-in user's own profile (/me/profile).
import { z } from "zod";

export const nicknameErrorSchema = z.enum(["too_short", "too_long", "bad_chars", "must_start_with_letter", "reserved", "profane"]);

export const myProfileSchema = z.object({
  nickname: z.string().nullable(),
  name: z.string().nullable().describe("Shown to others: nickname, else the moderated Google name"),
  image: z.string().nullable().describe("Shown to others: uploaded avatar, else the Google picture"),
  hasCustomAvatar: z.boolean(),
  email: z.string(),
  memberSince: z.string().describe("ISO date of registration"),
  nicknameChangeAvailableAt: z.string().nullable().describe("ISO; null = the nickname can be changed now"),
});
```

- [ ] **Step 2: Register it** — in `api/src/contracts/index.ts` add `import { myProfileSchema } from "./profile";` and the entry `MyProfile: myProfileSchema,` next to `MyPoints: myPointsSchema,`. In `web/src/types/api.ts` add `MyProfile,` to the `export type { … } from "./contracts"` list (alphabetical, after `MyPoints`).

- [ ] **Step 3: Regenerate and check**

Run: `cd $WT/api && npm run contracts && npx vitest run src/contracts/contracts.test.ts`
Expected: `web/src/types/contracts.d.ts` gains `export type MyProfile = { … }`; test PASS.

- [ ] **Step 4: Commit**

```bash
git add api/src/contracts/profile.ts api/src/contracts/index.ts web/src/types/contracts.d.ts web/src/types/api.ts
git commit -m "api(profile): контракт MyProfile"
```

---

### Task 6: `GET /me/profile` and `PATCH /me/profile`

**Files:**
- Modify: `api/src/routes/me.ts`
- Test: `api/src/routes/me.test.ts` (append a `describe`)

- [ ] **Step 1: Write the failing tests** — append to `me.test.ts` (it already has `call()`, the token and the server). Add the import `import { myProfileSchema } from "../contracts/profile";` and `import { Prisma } from "../generated/prisma/client";` at the top.

```ts
describe("/me/profile", () => {
  const row = {
    nickname: null, nicknameChangedAt: null, name: "Ann", avatarUrl: null, image: "https://g/p.jpg",
    email: "a@b.c", createdAt: new Date("2026-11-01T10:00:00Z"),
  };

  it("GET returns the profile with the effective public name and picture", async () => {
    const r = await call({ "user.findUniqueOrThrow": row }, "/me/profile");
    expect(r.status).toBe(200);
    expect(myProfileSchema.parse(r.body)).toEqual({
      nickname: null, name: "Ann", image: "https://g/p.jpg", hasCustomAvatar: false, email: "a@b.c",
      memberSince: "2026-11-01T10:00:00.000Z", nicknameChangeAvailableAt: null,
    });
  });

  it("PATCH sets the first nickname (free) and stamps nicknameChangedAt", async () => {
    let data: Record<string, unknown> | undefined;
    const r = await call({
      "user.findUniqueOrThrow": row,
      "user.update": (a: { data: Record<string, unknown> }) => { data = a.data; return { ...row, nickname: "pokerfox", nicknameChangedAt: new Date() }; },
    }, "/me/profile", "PATCH", true, { nickname: " PokerFox " });
    expect(r.status).toBe(200);
    expect(data?.nickname).toBe("pokerfox");
    expect(data?.nicknameChangedAt).toBeDefined();
    expect(r.body.nickname).toBe("pokerfox");
  });

  it("PATCH with the same nickname changes nothing and does not restart the cooldown", async () => {
    let updated = false;
    const r = await call({
      "user.findUniqueOrThrow": { ...row, nickname: "pokerfox", nicknameChangedAt: new Date() },
      "user.update": () => { updated = true; return row; },
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(r.status).toBe(200);
    expect(updated).toBe(false);
  });

  it("PATCH rejects a bad nickname with its reason", async () => {
    const r = await call({ "user.findUniqueOrThrow": row }, "/me/profile", "PATCH", true, { nickname: "7up" });
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("must_start_with_letter");
  });

  it("PATCH inside the 30 days → 429 with the date it opens", async () => {
    const r = await call({ "user.findUniqueOrThrow": { ...row, nickname: "old_one", nicknameChangedAt: new Date() } },
      "/me/profile", "PATCH", true, { nickname: "new_one" });
    expect(r.status).toBe(429);
    expect(r.body.error).toBe("nickname_cooldown");
  });

  it("PATCH with a taken nickname → 409 nickname_taken", async () => {
    const r = await call({
      "user.findUniqueOrThrow": row,
      "user.update": () => { throw new Prisma.PrismaClientKnownRequestError("dup", { code: "P2002", clientVersion: "7" }); },
    }, "/me/profile", "PATCH", true, { nickname: "pokerfox" });
    expect(r.status).toBe(409);
    expect(r.body.error).toBe("nickname_taken");
  });

  it("needs a token", async () => {
    expect((await call({}, "/me/profile", "GET", false)).status).toBe(401);
  });
});
```

- [ ] **Step 2: Run to see them fail**

Run: `cd $WT/api && npx vitest run src/routes/me.test.ts -t "/me/profile"` — Expected: FAIL (404 on the new paths).

- [ ] **Step 3: Implement** — add to `api/src/routes/me.ts` (above `export default router`):

```ts
import { Prisma } from "../generated/prisma/client";
import { checkNickname, nicknameChangeAvailableAt } from "../lib/profile/nickname";
import { USER_FACE, publicUser } from "../lib/profile/public-user";

const PROFILE_SELECT = { ...USER_FACE, nicknameChangedAt: true, email: true, createdAt: true } as const;
type ProfileRow = Prisma.UserGetPayload<{ select: typeof PROFILE_SELECT }>;

function profileDto(u: ProfileRow, now: Date) {
  return {
    nickname: u.nickname,
    ...publicUser(u),
    hasCustomAvatar: u.avatarUrl !== null,
    email: u.email,
    memberSince: u.createdAt.toISOString(),
    nicknameChangeAvailableAt: nicknameChangeAvailableAt(u.nicknameChangedAt, now)?.toISOString() ?? null,
  };
}

// GET /me/profile — own nickname, public name/picture, when the nickname can change next
router.get("/profile", asyncHandler(async (req: AuthRequest, res) => {
  const u = await prisma.user.findUniqueOrThrow({ where: { id: req.userId! }, select: PROFILE_SELECT });
  res.json(profileDto(u, new Date()));
}));

const nicknameBody = z.object({ nickname: z.string().max(100) });

// PATCH /me/profile {nickname} — first set free, then once per 30 days; same value = no-op
router.patch("/profile", asyncHandler(async (req: AuthRequest, res) => {
  const parsed = nicknameBody.safeParse(req.body);
  if (!parsed.success) {
    sendError(res, 400, "invalid_body", "nickname: string");
    return;
  }
  const check = checkNickname(parsed.data.nickname);
  if (!check.ok) {
    sendError(res, 400, check.error, "Invalid nickname");
    return;
  }
  const now = new Date();
  const me = await prisma.user.findUniqueOrThrow({ where: { id: req.userId! }, select: PROFILE_SELECT });
  if (me.nickname === check.nickname) {
    res.json(profileDto(me, now));
    return;
  }
  const opensAt = nicknameChangeAvailableAt(me.nicknameChangedAt, now);
  if (opensAt) {
    sendError(res, 429, "nickname_cooldown", `Next change after ${opensAt.toISOString()}`);
    return;
  }
  try {
    const u = await prisma.user.update({
      where: { id: req.userId! },
      data: { nickname: check.nickname, nicknameChangedAt: now },
      select: PROFILE_SELECT,
    });
    res.json(profileDto(u, now));
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      sendError(res, 409, "nickname_taken", "Nickname is taken");
      return;
    }
    throw e;
  }
}));
```

Note: the first set also stamps `nicknameChangedAt`, so the 30 days start from the first choice — matches the design copy «Ник можно менять раз в 30 дней».

- [ ] **Step 4: Run the tests** — `cd $WT/api && npx vitest run src/routes/me.test.ts` — Expected: PASS (old and new).

- [ ] **Step 5: Commit**

```bash
git add api/src/routes/me.ts api/src/routes/me.test.ts
git commit -m "api(profile): GET/PATCH /me/profile — ник"
```

---

### Task 7: Avatar upload `PUT /me/avatar`, `DELETE /me/avatar`

**Files:**
- Create: `api/src/lib/profile/avatar.ts`, `api/src/lib/profile/avatar.test.ts`
- Modify: `api/src/routes/me.ts`, `api/src/routes/me.test.ts`

- [ ] **Step 1: Write the failing test for the sniffer**

```ts
// api/src/lib/profile/avatar.test.ts
import { describe, it, expect } from "vitest";
import { sniffImage, AVATAR_MAX_BYTES } from "./avatar";

const bytes = (...b: number[]) => Buffer.from([...b, ...new Array(16).fill(0)]);

describe("sniffImage", () => {
  it("recognizes webp, png, jpeg by magic bytes", () => {
    expect(sniffImage(Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 ")]))).toEqual({ ext: "webp", type: "image/webp" });
    expect(sniffImage(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toEqual({ ext: "png", type: "image/png" });
    expect(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))).toEqual({ ext: "jpg", type: "image/jpeg" });
  });
  it("rejects anything else (svg, gif, html)", () => {
    expect(sniffImage(Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"))).toBeNull();
    expect(sniffImage(Buffer.from("GIF89a……………"))).toBeNull();
    expect(sniffImage(Buffer.alloc(0))).toBeNull();
  });
  it("limit is 1 MB", () => {
    expect(AVATAR_MAX_BYTES).toBe(1024 * 1024);
  });
});
```

- [ ] **Step 2: Run to see it fail** — `npx vitest run src/lib/profile/avatar.test.ts` → FAIL.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/profile/avatar.ts — what an uploaded avatar may be. The browser already resized it to 512² WebP.
export const AVATAR_MAX_BYTES = 1024 * 1024;

export type AvatarKind = { ext: "webp" | "png" | "jpg"; type: "image/webp" | "image/png" | "image/jpeg" };

/** Detects the format by magic bytes (never trust Content-Type); null = not an accepted image. */
export function sniffImage(b: Buffer): AvatarKind | null {
  if (b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (b.length >= 8 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) return { ext: "png", type: "image/png" };
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  return null;
}
```

- [ ] **Step 4: Run** — Expected: PASS.

- [ ] **Step 5: Write the failing route tests** — in `me.test.ts`, mock S3 at the top next to the prisma mock (same pattern as `feedback.test.ts`):

```ts
const s3 = vi.hoisted(() => ({ on: true, uploads: [] as { key: string; type: string }[] }));
vi.mock("../lib/s3", () => ({
  s3Configured: () => s3.on,
  uploadBuffer: async (_b: Buffer, key: string, type: string) => { s3.uploads.push({ key, type }); return `https://cdn.test/${key}`; },
}));
```

Add a raw-body helper and the tests:

```ts
async function upload(spec: FakeSpec, body: Buffer, type = "image/webp") {
  forgetUser("g-me");
  h.db = fakePrisma({ "user.upsert": { id: "u1", role: "USER", bannedAt: null }, ...spec });
  const res = await fetch(base + "/me/avatar", { method: "PUT", headers: { authorization: `Bearer ${token}`, "content-type": type }, body });
  return { status: res.status, body: await res.json() };
}
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 "), Buffer.alloc(64)]);
const profileRow = { nickname: null, nicknameChangedAt: null, name: "Ann", avatarUrl: null, image: null, email: "a@b.c", createdAt: new Date("2026-11-01T10:00:00Z") };

describe("/me/avatar", () => {
  it("PUT stores the image under avatars/<userId>/ and returns the profile", async () => {
    s3.on = true; s3.uploads = [];
    let saved: unknown;
    const r = await upload({ "user.update": (a: { data: { avatarUrl: string } }) => { saved = a.data.avatarUrl; return { ...profileRow, avatarUrl: a.data.avatarUrl }; } }, WEBP);
    expect(r.status).toBe(200);
    expect(s3.uploads[0].key).toMatch(/^avatars\/u1\/[0-9a-f-]{36}\.webp$/);
    expect(s3.uploads[0].type).toBe("image/webp");
    expect(saved).toBe(`https://cdn.test/${s3.uploads[0].key}`);
    expect(r.body.hasCustomAvatar).toBe(true);
  });
  it("PUT rejects a non-image even if Content-Type says webp", async () => {
    s3.on = true;
    const r = await upload({}, Buffer.from("<svg/>"));
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("bad_image");
  });
  it("PUT over 1 MB → 413", async () => {
    s3.on = true;
    const r = await upload({}, Buffer.concat([WEBP, Buffer.alloc(1024 * 1024)]));
    expect(r.status).toBe(413);
  });
  it("PUT without S3 → 503", async () => {
    s3.on = false;
    const r = await upload({}, WEBP);
    expect(r.status).toBe(503);
  });
  it("DELETE goes back to the Google picture", async () => {
    let data: unknown;
    const r = await call({ "user.update": (a: { data: unknown }) => { data = a.data; return { ...profileRow, image: "https://g/p.jpg" }; } }, "/me/avatar", "DELETE");
    expect(r.status).toBe(200);
    expect(data).toEqual({ avatarUrl: null });
    expect(r.body).toMatchObject({ hasCustomAvatar: false, image: "https://g/p.jpg" });
  });
});
```

An oversized body is answered by `errorHandler` (`PARSER_CODES["entity.too.large"]` → 413 `too_large`), so the third test needs no extra code.

- [ ] **Step 6: Run to see them fail** — `npx vitest run src/routes/me.test.ts -t "/me/avatar"` → FAIL (404).

- [ ] **Step 7: Implement** — in `api/src/routes/me.ts`:

```ts
import express from "express";
import { randomUUID } from "crypto";
import { s3Configured, uploadBuffer } from "../lib/s3";
import { AVATAR_MAX_BYTES, sniffImage } from "../lib/profile/avatar";

// PUT /me/avatar — raw image body (the web sends a 512² WebP); stored on our CDN
router.put(
  "/avatar",
  express.raw({ type: ["image/webp", "image/png", "image/jpeg"], limit: AVATAR_MAX_BYTES }),
  asyncHandler(async (req: AuthRequest, res) => {
    if (!s3Configured()) {
      sendError(res, 503, "uploads_off", "Uploads are not configured");
      return;
    }
    const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const kind = sniffImage(body);
    if (!kind) {
      sendError(res, 400, "bad_image", "Send a WebP, PNG or JPEG");
      return;
    }
    const url = await uploadBuffer(body, `avatars/${req.userId}/${randomUUID()}.${kind.ext}`, kind.type);
    const u = await prisma.user.update({ where: { id: req.userId! }, data: { avatarUrl: url }, select: PROFILE_SELECT });
    res.json(profileDto(u, new Date()));
  }),
);

// DELETE /me/avatar — back to the Google picture (the old file stays on the CDN)
router.delete("/avatar", asyncHandler(async (req: AuthRequest, res) => {
  const u = await prisma.user.update({ where: { id: req.userId! }, data: { avatarUrl: null }, select: PROFILE_SELECT });
  res.json(profileDto(u, new Date()));
}));
```

`api/src/index.ts` parses JSON with `express.json` only for `application/json`, so the raw image body reaches this route untouched — no change there.

- [ ] **Step 8: Run all API tests and types**

Run: `cd $WT/api && npx vitest run && npx tsc --noEmit` — Expected: all PASS, no type errors.

- [ ] **Step 9: Commit**

```bash
git add api/src/lib/profile/avatar.ts api/src/lib/profile/avatar.test.ts api/src/routes/me.ts api/src/routes/me.test.ts
git commit -m "api(profile): загрузка и сброс аватара /me/avatar"
```

---

### Task 8: Entity `viewer` — profile query, nickname rules, avatar

**Files:**
- Create: `web/src/entities/viewer/api/use-my-profile.ts`
- Create: `web/src/entities/viewer/lib/nickname.ts`, `web/src/entities/viewer/lib/nickname.test.ts`
- Create: `web/src/entities/viewer/ui/viewer-avatar.tsx`
- Create: `web/src/entities/viewer/index.ts`

- [ ] **Step 1: Failing test for the client-side rules** (mirror of the API, so the form can say what's wrong before sending; the API stays the authority — profanity is checked only there)

```ts
// web/src/entities/viewer/lib/nickname.test.ts
import { describe, it, expect } from "vitest";
import { checkNickname } from "./nickname";

describe("checkNickname (client mirror of api/src/lib/profile/nickname.ts)", () => {
  it("normalizes", () => expect(checkNickname(" PokerFox ")).toEqual({ ok: true, nickname: "pokerfox" }));
  it("length", () => {
    expect(checkNickname("ab")).toEqual({ ok: false, error: "too_short" });
    expect(checkNickname("a".repeat(21))).toEqual({ ok: false, error: "too_long" });
  });
  it("chars and first letter", () => {
    expect(checkNickname("покер")).toEqual({ ok: false, error: "bad_chars" });
    expect(checkNickname("1fox")).toEqual({ ok: false, error: "must_start_with_letter" });
  });
  it("reserved", () => expect(checkNickname("pokerlife")).toEqual({ ok: false, error: "reserved" }));
});
```

- [ ] **Step 2: Run to see it fail** — `cd $WT/web && npx vitest run src/entities/viewer/lib/nickname.test.ts` → FAIL.

- [ ] **Step 3: Implement the rules**

```ts
// web/src/entities/viewer/lib/nickname.ts — same rules as api/src/lib/profile/nickname.ts (minus profanity, API-only).
export const NICKNAME_MAX = 20;

const RESERVED = new Set([
  "admin", "administrator", "moderator", "mod", "support", "root", "system", "editor", "anon", "anonymous", "me",
]);

export type NicknameError = "too_short" | "too_long" | "bad_chars" | "must_start_with_letter" | "reserved" | "profane";
export type NicknameCheck = { ok: true; nickname: string } | { ok: false; error: NicknameError };

export const checkNickname = (raw: string): NicknameCheck => {
  const v = raw.trim().toLowerCase();
  if (v.length < 3) return { ok: false, error: "too_short" };
  if (v.length > NICKNAME_MAX) return { ok: false, error: "too_long" };
  if (!/^[a-z0-9_]+$/.test(v)) return { ok: false, error: "bad_chars" };
  if (!/^[a-z]/.test(v)) return { ok: false, error: "must_start_with_letter" };
  if (RESERVED.has(v) || v.startsWith("pokerlife")) return { ok: false, error: "reserved" };
  return { ok: true, nickname: v };
};
```

- [ ] **Step 4: Run** — Expected: PASS.

- [ ] **Step 5: The query hook**

```ts
// web/src/entities/viewer/api/use-my-profile.ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import type { MyProfile } from "@/types/api";

export const MY_PROFILE_KEY = ["me", "profile"] as const;

/** The signed-in user's own profile; disabled for a guest. */
export const useMyProfile = () => {
  const token = useAccessToken();
  return useQuery({
    queryKey: MY_PROFILE_KEY,
    queryFn: () => apiFetchWithError<MyProfile>("/me/profile", token, { cache: "no-store" }),
    enabled: !!token,
    staleTime: 5 * 60 * 1000,
  });
};
```

- [ ] **Step 6: The avatar** — the header, the menu and the profile card all show the viewer; the uploaded avatar wins over the session's Google picture.

```tsx
// web/src/entities/viewer/ui/viewer-avatar.tsx
"use client";

import { useSession } from "next-auth/react";
import { Avatar } from "@/components/ui/avatar";
import { useMyProfile } from "../api/use-my-profile";

type ViewerAvatarProps = { className?: string };

/** The signed-in user's picture: uploaded avatar → Google picture → initials. Nothing for a guest. */
export const ViewerAvatar = ({ className }: ViewerAvatarProps) => {
  const { data: session } = useSession();
  const { data: profile } = useMyProfile();
  if (!session?.user) return null;
  const name = profile?.name ?? session.user.name ?? "";
  return <Avatar src={profile?.image ?? session.user.image} name={name} className={className} />;
};
```

- [ ] **Step 7: Public API**

```ts
// web/src/entities/viewer/index.ts — the signed-in user. Import from "@/entities/viewer" only.
export { useMyProfile, MY_PROFILE_KEY } from "./api/use-my-profile";
export { checkNickname, NICKNAME_MAX, type NicknameError, type NicknameCheck } from "./lib/nickname";
export { ViewerAvatar } from "./ui/viewer-avatar";
```

- [ ] **Step 8: Lint and types**

Run: `cd $WT/web && npx eslint src/entities/viewer && npx tsc --noEmit` — Expected: clean.

- [ ] **Step 9: Commit**

```bash
git add web/src/entities/viewer
git commit -m "web(viewer): сущность viewer — профиль, правила ника, аватар"
```

---

### Task 9: Feature `edit-nickname`

**Files:**
- Create: `web/src/features/edit-nickname/lib/nickname-error.ts`, `.../lib/nickname-error.test.ts`
- Create: `web/src/features/edit-nickname/model/use-update-nickname.ts`
- Create: `web/src/features/edit-nickname/ui/nickname-form.tsx`
- Create: `web/src/features/edit-nickname/index.ts`

- [ ] **Step 1: Failing test — mapping any outcome to one i18n key**

```ts
// web/src/features/edit-nickname/lib/nickname-error.test.ts
import { describe, it, expect } from "vitest";
import { ApiError } from "@/lib/api";
import { nicknameErrorKey } from "./nickname-error";

describe("nicknameErrorKey", () => {
  it("rule errors map to their own key", () => {
    expect(nicknameErrorKey("too_short")).toBe("nickname.errors.too_short");
  });
  it("API errors map by code", () => {
    expect(nicknameErrorKey(new ApiError(409, "nickname_taken"))).toBe("nickname.errors.taken");
    expect(nicknameErrorKey(new ApiError(429, "nickname_cooldown"))).toBe("nickname.errors.cooldown");
    expect(nicknameErrorKey(new ApiError(400, "profane"))).toBe("nickname.errors.profane");
  });
  it("anything else is a generic error", () => {
    expect(nicknameErrorKey(new Error("network"))).toBe("nickname.errors.generic");
  });
});
```

- [ ] **Step 2: Run to see it fail** — `npx vitest run src/features/edit-nickname` → FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/features/edit-nickname/lib/nickname-error.ts
import { ApiError } from "@/lib/api";
import type { NicknameError } from "@/entities/viewer";

const RULES: NicknameError[] = ["too_short", "too_long", "bad_chars", "must_start_with_letter", "reserved", "profane"];

/** i18n key (namespace "me") for a client rule error or a failed PATCH /me/profile. */
export const nicknameErrorKey = (e: NicknameError | unknown): string => {
  if (typeof e === "string" && RULES.includes(e as NicknameError)) return `nickname.errors.${e}`;
  if (e instanceof ApiError) {
    if (e.code === "nickname_taken") return "nickname.errors.taken";
    if (e.code === "nickname_cooldown") return "nickname.errors.cooldown";
    if (e.code && RULES.includes(e.code as NicknameError)) return `nickname.errors.${e.code}`;
  }
  return "nickname.errors.generic";
};
```

- [ ] **Step 4: Run** — Expected: PASS.

- [ ] **Step 5: The mutation**

```ts
// web/src/features/edit-nickname/model/use-update-nickname.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_PROFILE_KEY } from "@/entities/viewer";
import type { MyProfile } from "@/types/api";

export const useUpdateNickname = () => {
  const token = useAccessToken();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (nickname: string) =>
      apiFetchWithError<MyProfile>("/me/profile", token, { method: "PATCH", body: JSON.stringify({ nickname }) }),
    onSuccess: (profile) => {
      qc.setQueryData(MY_PROFILE_KEY, profile);
      // names in comments / leaderboard / stakes are server data: refetch what is on screen
      void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" });
    },
  });
};
```

- [ ] **Step 6: The form** — layout from the Doop card: label «Ник», input, hint, then a row «Ник можно менять раз в 30 дней» + «Сохранить».

```tsx
// web/src/features/edit-nickname/ui/nickname-form.tsx
"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { FormField, INPUT_BOX } from "@/components/ui/form-field";
import { pill } from "@/components/ui/pill";
import { checkNickname, NICKNAME_MAX, useMyProfile } from "@/entities/viewer";
import { nicknameErrorKey } from "../lib/nickname-error";
import { useUpdateNickname } from "../model/use-update-nickname";

export const NicknameForm = () => {
  const t = useTranslations("me");
  const format = useFormatter();
  const { data: profile } = useMyProfile();
  const save = useUpdateNickname();
  const [value, setValue] = useState<string | null>(null);
  const current = value ?? profile?.nickname ?? "";
  const check = checkNickname(current);
  const dirty = check.ok && check.nickname !== profile?.nickname;
  const lockedUntil = profile?.nicknameChangeAvailableAt ? new Date(profile.nicknameChangeAvailableAt) : null;
  const error = value !== null && !check.ok ? nicknameErrorKey(check.error) : save.error ? nicknameErrorKey(save.error) : null;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (check.ok && dirty && !lockedUntil) save.mutate(check.nickname, { onSuccess: () => setValue(null) });
      }}
    >
      <FormField label={t("nickname.label")} htmlFor="nickname" hint={t("nickname.hint")} error={error ? t(error) : undefined}>
        <input
          id="nickname"
          className={INPUT_BOX}
          value={current}
          maxLength={NICKNAME_MAX}
          autoComplete="nickname"
          disabled={!!lockedUntil}
          aria-invalid={!!error}
          onChange={(e) => setValue(e.target.value)}
        />
      </FormField>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="text-xs text-muted-foreground">
          {lockedUntil
            ? t("nickname.lockedUntil", { date: format.dateTime(lockedUntil, { day: "numeric", month: "long" }) })
            : t("nickname.cooldown")}
        </span>
        <button type="submit" className={pill({ tone: "solid", size: "sm" })} disabled={!dirty || !!lockedUntil || save.isPending}>
          {t("nickname.save")}
        </button>
      </div>
    </form>
  );
};
```

- [ ] **Step 7: Public API**

```ts
// web/src/features/edit-nickname/index.ts
export { NicknameForm } from "./ui/nickname-form";
```

- [ ] **Step 8: Lint, types, commit**

Run: `cd $WT/web && npx eslint src/features/edit-nickname && npx tsc --noEmit` — Expected: clean (the `me` messages are added in Task 12; `t()` keys are not type-checked).

```bash
git add web/src/features/edit-nickname
git commit -m "web(edit-nickname): форма ника"
```

---

### Task 10: Feature `change-avatar`

**Files:**
- Create: `web/src/features/change-avatar/lib/square-crop.ts`, `.../lib/square-crop.test.ts`
- Create: `web/src/features/change-avatar/lib/resize-avatar.ts`
- Create: `web/src/features/change-avatar/model/use-avatar.ts`
- Create: `web/src/features/change-avatar/ui/avatar-picker.tsx`
- Create: `web/src/features/change-avatar/index.ts`

- [ ] **Step 1: Failing test for the crop math** (the canvas part is not unit-testable; the math is)

```ts
// web/src/features/change-avatar/lib/square-crop.test.ts
import { describe, it, expect } from "vitest";
import { squareCrop } from "./square-crop";

describe("squareCrop", () => {
  it("centers a square on a landscape image", () => {
    expect(squareCrop(1200, 800)).toEqual({ sx: 200, sy: 0, size: 800 });
  });
  it("centers a square on a portrait image", () => {
    expect(squareCrop(600, 1000)).toEqual({ sx: 0, sy: 200, size: 600 });
  });
  it("keeps a square as is", () => {
    expect(squareCrop(512, 512)).toEqual({ sx: 0, sy: 0, size: 512 });
  });
});
```

- [ ] **Step 2: Run to see it fail** → FAIL.

- [ ] **Step 3: Implement the math and the resize**

```ts
// web/src/features/change-avatar/lib/square-crop.ts
/** The largest centered square of a w×h image. */
export const squareCrop = (w: number, h: number) => {
  const size = Math.min(w, h);
  return { sx: Math.round((w - size) / 2), sy: Math.round((h - size) / 2), size };
};
```

```ts
// web/src/features/change-avatar/lib/resize-avatar.ts
import { squareCrop } from "./square-crop";

export const AVATAR_SIDE = 512;

/** Center-crops to a square and encodes a 512×512 WebP (≈30–80 KB), so the API stores a small file. */
export const resizeAvatar = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  const { sx, sy, size } = squareCrop(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIDE;
  canvas.height = AVATAR_SIDE;
  canvas.getContext("2d")!.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIDE, AVATAR_SIDE);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/webp", 0.85),
  );
};
```

- [ ] **Step 4: Run the test** — PASS.

- [ ] **Step 5: Mutations**

```ts
// web/src/features/change-avatar/model/use-avatar.ts
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiBase } from "@/lib/api-url";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { useAccessToken } from "@/shared/api";
import { MY_PROFILE_KEY } from "@/entities/viewer";
import type { MyProfile } from "@/types/api";
import { resizeAvatar } from "../lib/resize-avatar";

const useOnProfile = () => {
  const qc = useQueryClient();
  return (profile: MyProfile) => {
    qc.setQueryData(MY_PROFILE_KEY, profile);
    void qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  };
};

export const useUploadAvatar = () => {
  const token = useAccessToken();
  const onProfile = useOnProfile();
  return useMutation({
    mutationFn: async (file: File) => {
      const body = await resizeAvatar(file);
      // raw body, not JSON: apiFetchWithError forces Content-Type: application/json
      const res = await fetch(`${apiBase()}/me/avatar`, {
        method: "PUT",
        headers: { "Content-Type": "image/webp", Authorization: `Bearer ${token}` },
        body,
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string; message?: string };
        throw new ApiError(res.status, err.error ?? null, err.message ?? null);
      }
      return (await res.json()) as MyProfile;
    },
    onSuccess: onProfile,
  });
};

export const useDeleteAvatar = () => {
  const token = useAccessToken();
  const onProfile = useOnProfile();
  return useMutation({
    mutationFn: () => apiFetchWithError<MyProfile>("/me/avatar", token, { method: "DELETE" }),
    onSuccess: onProfile,
  });
};
```

- [ ] **Step 6: The picker** — big avatar with the accent ring and a round camera button; «Загрузить фото» / «Удалить» links (Doop: profile card top row).

```tsx
// web/src/features/change-avatar/ui/avatar-picker.tsx
"use client";

import { useRef } from "react";
import { Camera } from "lucide-react";
import { useTranslations } from "next-intl";
import { ViewerAvatar, useMyProfile } from "@/entities/viewer";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useDeleteAvatar, useUploadAvatar } from "../model/use-avatar";

type AvatarPickerProps = { className?: string };

export const AvatarPicker = ({ className }: AvatarPickerProps) => {
  const t = useTranslations("me");
  const input = useRef<HTMLInputElement>(null);
  const { data: profile } = useMyProfile();
  const upload = useUploadAvatar();
  const remove = useDeleteAvatar();
  const pick = () => input.current?.click();

  return (
    <div className={cn("flex items-center gap-5", className)}>
      <div className="relative shrink-0">
        <ViewerAvatar className="size-26 text-2xl ring-[3px] ring-surface ring-offset-0 shadow-[0_0_0_5px_var(--accent-brand)]" />
        <button
          type="button"
          onClick={pick}
          aria-label={t("avatar.upload")}
          className={cn("absolute -bottom-0.5 -right-0.5 grid size-9 place-items-center rounded-full bg-brand text-brand-foreground ring-[3px] ring-surface", FOCUS_RING)}
        >
          <Camera className="size-4.5" aria-hidden />
        </button>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="font-display text-2xl font-bold tracking-tight">{profile?.name ?? ""}</span>
        <div className="flex gap-3.5 text-sm font-semibold">
          <button type="button" onClick={pick} disabled={upload.isPending} className="cursor-pointer text-brand disabled:opacity-60">
            {upload.isPending ? t("avatar.uploading") : t("avatar.upload")}
          </button>
          {profile?.hasCustomAvatar && (
            <button type="button" onClick={() => remove.mutate()} disabled={remove.isPending} className="cursor-pointer text-muted-foreground">
              {t("avatar.remove")}
            </button>
          )}
        </div>
        {upload.isError && <span className="text-xs text-[#ff5a5a]">{t("avatar.error")}</span>}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) upload.mutate(file);
          e.target.value = "";
        }}
      />
    </div>
  );
};
```

If `size-26` / `size-4.5` are not in the Tailwind scale used by the project, use `size-[104px]` / `size-[18px]`.

- [ ] **Step 7: Public API**

```ts
// web/src/features/change-avatar/index.ts
export { AvatarPicker } from "./ui/avatar-picker";
```

- [ ] **Step 8: Lint, types, commit**

Run: `cd $WT/web && npx vitest run src/features/change-avatar && npx eslint src/features/change-avatar && npx tsc --noEmit`

```bash
git add web/src/features/change-avatar
git commit -m "web(change-avatar): загрузка аватара с обрезкой до 512×512 WebP"
```

---

### Task 11: Widgets `me-tabs` and `profile-settings`, route `/me`

**Files:**
- Create: `web/src/widgets/me-tabs/lib/tabs.ts`, `.../lib/tabs.test.ts`, `.../ui/me-tabs.tsx`, `.../index.ts`
- Create: `web/src/widgets/profile-settings/ui/profile-card.tsx`, `.../ui/profile-settings.tsx`, `.../index.ts`
- Create: `web/src/app/[locale]/me/layout.tsx`, `web/src/app/[locale]/me/page.tsx`

- [ ] **Step 1: Failing test for the tab list**

```ts
// web/src/widgets/me-tabs/lib/tabs.test.ts
import { describe, it, expect } from "vitest";
import { ME_TABS, activeTab } from "./tabs";

describe("me tabs", () => {
  it("starts with the profile tab at /me", () => {
    expect(ME_TABS[0]).toEqual({ id: "profile", href: "/me" });
  });
  it("picks the tab by path (locale prefix already stripped by next-intl)", () => {
    expect(activeTab("/me")).toBe("profile");
    expect(activeTab("/me/unknown")).toBe("profile");
  });
});
```

- [ ] **Step 2: Run to see it fail** → FAIL.

- [ ] **Step 3: Implement**

```ts
// web/src/widgets/me-tabs/lib/tabs.ts — parts 2–3 append { id: "predictions", href: "/me/predictions" }, { id: "subscriptions", href: "/me/subscriptions" }.
export type MeTab = { id: "profile"; href: "/me" };

export const ME_TABS: MeTab[] = [{ id: "profile", href: "/me" }];

/** The longest tab href that prefixes the path; /me as the fallback. */
export const activeTab = (path: string): MeTab["id"] =>
  [...ME_TABS].sort((a, b) => b.href.length - a.href.length).find((t) => path === t.href || path.startsWith(`${t.href}/`))?.id ?? "profile";
```

```tsx
// web/src/widgets/me-tabs/ui/me-tabs.tsx
"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { FOCUS_RING_INSET } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { ME_TABS, activeTab } from "../lib/tabs";

/** «Профиль / Мои прогнозы / Подписки» — links styled like SegmentedTabs (Doop SegItem). */
export const MeTabs = () => {
  const t = useTranslations("me.tabs");
  const current = activeTab(usePathname());
  return (
    <nav className="no-scrollbar flex gap-1 overflow-x-auto">
      {ME_TABS.map((tab) => (
        <Link
          key={tab.id}
          href={tab.href}
          aria-current={tab.id === current ? "page" : undefined}
          className={cn(
            "inline-flex h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
            FOCUS_RING_INSET,
            tab.id === current ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {t(tab.id)}
        </Link>
      ))}
    </nav>
  );
};
```

```ts
// web/src/widgets/me-tabs/index.ts
export { MeTabs } from "./ui/me-tabs";
```

- [ ] **Step 4: The profile card and the settings grid** — desktop: 420px left column (this card), right column reserved for notifications (part 5); mobile: one column.

```tsx
// web/src/widgets/profile-settings/ui/profile-card.tsx
"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Tile } from "@/components/ui/tile";
import { AvatarPicker } from "@/features/change-avatar";
import { NicknameForm } from "@/features/edit-nickname";
import { useMyProfile } from "@/entities/viewer";

export const ProfileCard = () => {
  const t = useTranslations("me");
  const format = useFormatter();
  const { data: profile } = useMyProfile();
  return (
    <Tile className="p-5 md:p-7">
      <AvatarPicker />
      {profile && (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("memberSince", { date: format.dateTime(new Date(profile.memberSince), { month: "long", year: "numeric" }) })}
        </p>
      )}
      <div className="my-6 h-px bg-line" />
      <NicknameForm />
    </Tile>
  );
};
```

```tsx
// web/src/widgets/profile-settings/ui/profile-settings.tsx
import { ProfileCard } from "./profile-card";

/** Tab «Профиль». Parts 4–5 add «Аккаунты» under the card and «Уведомления» in the right column. */
export const ProfileSettings = () => (
  <div className="grid items-start gap-5 lg:grid-cols-[420px_minmax(0,1fr)]">
    <div className="flex flex-col gap-5">
      <ProfileCard />
    </div>
  </div>
);
```

```ts
// web/src/widgets/profile-settings/index.ts
export { ProfileSettings } from "./ui/profile-settings";
```

- [ ] **Step 5: The route** — layout = heading + tabs + guest gate; page = the profile tab.

```tsx
// web/src/app/[locale]/me/layout.tsx
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/lib/auth";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { MeTabs } from "@/widgets/me-tabs";
import { SignInPrompt } from "./sign-in-prompt";

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> };

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function MeLayout({ children, params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "me" });
  const session = await auth();
  return (
    <div className={cn(PAGE, "pb-16 pt-6 md:pt-10")}>
      <span className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{t("eyebrow")}</span>
      <div className="mt-2.5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <h1 className="font-display text-[26px] font-bold leading-none tracking-tight md:text-[44px]">{t("title")}</h1>
        {session && <MeTabs />}
      </div>
      <div className="mt-6 md:mt-8">{session ? children : <SignInPrompt />}</div>
    </div>
  );
}
```

```tsx
// web/src/app/[locale]/me/sign-in-prompt.tsx
"use client";

import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { pill } from "@/components/ui/pill";
import { Tile } from "@/components/ui/tile";

export function SignInPrompt() {
  const t = useTranslations("me");
  return (
    <Tile className="flex flex-col items-start gap-4 p-7">
      <p className="text-muted-foreground">{t("signInPrompt")}</p>
      <button type="button" className={pill({ tone: "solid" })} onClick={() => signIn("google")}>
        {t("signIn")}
      </button>
    </Tile>
  );
}
```

```tsx
// web/src/app/[locale]/me/page.tsx
import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProfileSettings } from "@/widgets/profile-settings";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "me" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function MePage({ params }: Props) {
  setRequestLocale((await params).locale);
  return <ProfileSettings />;
}
```

Before writing these, read `web/node_modules/next/dist/docs/` for layouts/metadata in this Next version (web/AGENTS.md), and `usePathname` from `@/i18n/navigation` returns the path without the locale prefix.

- [ ] **Step 6: Run tests, lint, types**

Run: `cd $WT/web && npx vitest run src/widgets/me-tabs && npx eslint src/widgets/me-tabs src/widgets/profile-settings "src/app/[locale]/me" && npx tsc --noEmit` — Expected: clean.

- [ ] **Step 7: Commit**

```bash
git add web/src/widgets/me-tabs web/src/widgets/profile-settings "web/src/app/[locale]/me"
git commit -m "web(me): страница /me — вкладки и карточка профиля"
```

---

### Task 12: Texts, header links, avatar everywhere

**Files:**
- Modify: `web/messages/ru.json`, `web/messages/en.json`
- Modify: `web/src/components/auth-button.tsx`, `web/src/components/header.tsx:73`, `web/src/components/mobile-menu.tsx:299`

- [ ] **Step 1: Messages** — add a top-level `"me"` namespace to `ru.json`:

```json
"me": {
  "eyebrow": "Аккаунт",
  "title": "Мой профиль",
  "tabs": { "profile": "Профиль", "predictions": "Мои прогнозы", "subscriptions": "Подписки" },
  "memberSince": "С нами с {date}",
  "signInPrompt": "Войдите, чтобы настроить профиль, следить за прогнозами и подписками.",
  "signIn": "Войти через Google",
  "avatar": { "upload": "Загрузить фото", "uploading": "Загружаем…", "remove": "Удалить", "error": "Не получилось загрузить фото. Нужен JPG, PNG или WebP." },
  "nickname": {
    "label": "Ник",
    "hint": "Виден в комментариях и в таблице лидеров. Латиница, цифры и _, 3–20 символов.",
    "cooldown": "Ник можно менять раз в 30 дней",
    "lockedUntil": "Следующая смена ника — {date}",
    "save": "Сохранить",
    "errors": {
      "too_short": "Слишком коротко — нужно от 3 символов",
      "too_long": "Слишком длинно — не больше 20 символов",
      "bad_chars": "Только латиница, цифры и _",
      "must_start_with_letter": "Ник начинается с буквы",
      "reserved": "Этот ник занят системой",
      "profane": "Выберите другой ник",
      "taken": "Этот ник уже занят",
      "cooldown": "Ник можно менять раз в 30 дней",
      "generic": "Не получилось сохранить. Попробуйте ещё раз."
    }
  }
}
```

and the same keys to `en.json`:

```json
"me": {
  "eyebrow": "Account",
  "title": "My profile",
  "tabs": { "profile": "Profile", "predictions": "My predictions", "subscriptions": "Following" },
  "memberSince": "Member since {date}",
  "signInPrompt": "Sign in to set up your profile and follow your predictions and subscriptions.",
  "signIn": "Sign in with Google",
  "avatar": { "upload": "Upload photo", "uploading": "Uploading…", "remove": "Remove", "error": "Couldn't upload the photo. Use JPG, PNG or WebP." },
  "nickname": {
    "label": "Nickname",
    "hint": "Shown in comments and on the leaderboard. Latin letters, digits and _, 3–20 characters.",
    "cooldown": "You can change your nickname once every 30 days",
    "lockedUntil": "Next nickname change: {date}",
    "save": "Save",
    "errors": {
      "too_short": "Too short — at least 3 characters",
      "too_long": "Too long — 20 characters max",
      "bad_chars": "Latin letters, digits and _ only",
      "must_start_with_letter": "Must start with a letter",
      "reserved": "This nickname is reserved",
      "profane": "Please choose another nickname",
      "taken": "This nickname is taken",
      "cooldown": "You can change your nickname once every 30 days",
      "generic": "Couldn't save. Please try again."
    }
  }
}
```

Run the messages check if the web has one: `cd $WT/web && npx vitest run -t messages` (skip if no such test).

- [ ] **Step 2: Header avatar → `/me`** — in `auth-button.tsx` replace the `RemoteImage` block with a link:

```tsx
import { Link } from "@/i18n/navigation";
import { ViewerAvatar } from "@/entities/viewer";
// …
        <Link href="/me" aria-label={t("profile")} className="hidden rounded-full xl:block">
          <ViewerAvatar className="size-7" />
        </Link>
```
In `header.tsx:73` and `mobile-menu.tsx:299` replace `<RemoteImage src={user.image} …/>` with `<Link href="/me"><ViewerAvatar className="…same size classes…" /></Link>` (keep each one's size/margin classes; in the mobile menu also close the drawer on click the same way its other links do). Add `"profile": "Мой профиль"` / `"profile": "My profile"` to the `auth` namespace in both message files. Remove `RemoteImage` imports that become unused.

- [ ] **Step 3: Lint and types** — `cd $WT/web && npx eslint src/components && npx tsc --noEmit` — clean.

- [ ] **Step 4: Commit**

```bash
git add web/messages/ru.json web/messages/en.json web/src/components/auth-button.tsx web/src/components/header.tsx web/src/components/mobile-menu.tsx
git commit -m "web(me): тексты, аватар в шапке ведёт в профиль"
```

---

### Task 13: End-to-end check in the browser

- [ ] **Step 1: Run everything**

Run: `cd $WT/api && npx vitest run && npx tsc --noEmit` and `cd $WT/web && npx vitest run && npx tsc --noEmit && npx eslint src`
Expected: all green.

- [ ] **Step 2: Start the app** (local DB + api + web; see `web/README.md`) and, signed in with Google, check against the Doop frames `5Nm0RY-e6L` (desktop 1280) and `A3lvJF_wnO` (mobile 390):
  - `/ru/me`: heading «Мой профиль», tab «Профиль» active, card with avatar, «С нами с …», nickname form.
  - Set nickname `pokerfox` → saved; the hint switches to «Следующая смена ника — <date + 30 days>» and the input is disabled.
  - Upload a landscape JPEG → the avatar becomes a centered square in the card and in the header; «Удалить» brings back the Google picture.
  - A comment you wrote and the leaderboard show `pokerfox` and the new avatar.
  - Signed out: `/ru/me` shows the sign-in prompt, no tabs. Page source has `<meta name="robots" content="noindex, nofollow">`.
  - Mobile 390px: one column, tabs fit without clipping.

- [ ] **Step 3: Open the PR** — push `feat/my-profile-1` and give the compare link
  `https://github.com/alexlexan/pokerlife/compare/main...feat/my-profile-1?expand=1`. The migration runs on deploy (`prisma migrate deploy` in the api entrypoint).
