# Newsroom Part 1 (Data Layer) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the future newsroom agents everything they write through: a secret-guarded `/agent/*` API, the new DB schema, a reorganized Notion desk, and a `newsroom` CLI in `parser/` that is the agents' only way to touch Notion and the API.

**Architecture:** API (Express 5 + Prisma 7) gets a new `routes/agent/` router behind `requireAgentSecret` (`x-agent-secret` / `AGENT_SECRET`); pure validation/mapping logic lives in `src/lib/agent*.ts` with vitest unit tests, route handlers stay thin. The parser gets `src/newsroom/`: a rate-limited Notion HTTP client, pure card/body mappers, a cards repository, publish/cleanup/digest/media modules and a CLI entry. The server-side Notion→DB sync and the old HendonMob/event scrapers are removed; TG polling state becomes per-channel.

**Tech Stack:** TypeScript, Express 5, Prisma 7 (pg adapter), PostgreSQL 16, vitest 3, Notion REST API (`Notion-Version: 2022-06-28`), AWS S3 SDK, OpenAI SDK (images).

**Spec:** `docs/superpowers/specs/2026-11-30-newsroom-agents-design.md`

---

## Conventions for every task

- API tests: `cd api && npx vitest run <file>`. Parser tests: `cd parser && npx vitest run <file>` (vitest is added in Task 11).
- Type check: `cd api && npx tsc --noEmit`, `cd parser && npx tsc --noEmit`.
- Local DB: `docker compose -f docker-compose.dev.yml up -d` from repo root. `api/.env` must point `DATABASE_URL` and `DIRECT_DATABASE_URL` at it.
- Commit after each task with the message given. End every commit message with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Express 5: `req.params.x` is `string | string[]` — cast with `as string`.
- Agent routes hand validated `Record<string, unknown>` objects to Prisma. Where `tsc` rejects one, cast at the call site to the matching input type, e.g. `data: scalar as Prisma.PostUncheckedUpdateInput`, `data as Prisma.PlayerUncheckedUpdateInput`, `f.data as Prisma.FestivalUncheckedUpdateInput`, `data as Prisma.EventUncheckedUpdateInput`, `f.data as Prisma.MediaSourceUpdateInput`, `{...} as Prisma.MediaSourceUncheckedCreateInput`, `{...} as Prisma.MediaAssetUncheckedCreateInput` (import `Prisma` from the generated client). Do not change runtime behaviour to satisfy types.
- Prisma client import path in the API: `../generated/prisma/client` (from `src/lib`) or `../../generated/prisma/client` (from `src/routes/agent`).

## File map

**API**
- Modify `api/prisma/schema.prisma` — new enums, fields, `PostPlayer`, `MediaAsset`.
- Create `api/src/middleware/agentSecret.ts` (+ `agentSecret.test.ts`) — `requireAgentSecret`.
- Create `api/src/lib/fields.ts` (+ test) — typed body parser used by all agent routes.
- Create `api/src/lib/slug.ts` (+ test) — RU→Latin slugify, post slug.
- Create `api/src/lib/agentPost.ts` (+ test) — post payload parsing.
- Create `api/src/lib/agentPlayers.ts` (+ test) — player/result payload parsing, result dedupe key.
- Create `api/src/routes/agent/{index,posts,players,festivals,media,state,channels,mediaSources}.ts`.
- Modify `api/src/index.ts` — mount `/agent`, require `AGENT_SECRET`, drop `/posts/sync`.
- Delete `api/src/routes/sync.ts`; remove scrape/sync handlers from `players.ts`, `festivals.ts`, `events.ts`.
- Modify `api/src/routes/posts.ts`, `api/src/routes/players.ts` — feeds/profile include `PostPlayer` links; expose new post fields.

**Parser**
- Create `parser/vitest.config.ts`; add vitest devDependency and `test`/`newsroom` scripts.
- Create `parser/src/newsroom/agentApi.ts` — fetch wrapper for `/agent/*`.
- Create `parser/src/newsroom/notion/limiter.ts` (+ test) — cross-process 3 req/s limiter.
- Create `parser/src/newsroom/notion/http.ts` (+ test) — Notion requests with retry.
- Create `parser/src/newsroom/card.ts` (+ test) — Card type, statuses, transitions, Notion props mapping.
- Create `parser/src/newsroom/body.ts` (+ test) — page body sections ↔ blocks.
- Create `parser/src/newsroom/cards.ts` (+ test) — cards repository.
- Create `parser/src/newsroom/publish.ts` (+ test) — card → `/agent/posts`.
- Create `parser/src/newsroom/admin.ts` (+ test) — `notion setup`, `notion cleanup`.
- Create `parser/src/newsroom/digest.ts` (+ test) — «Сводка» page.
- Create `parser/src/newsroom/media.ts` (+ test) — upload by URL, generate.
- Create `parser/src/newsroom/args.ts` (+ test) and `parser/src/newsroom/cli.ts` — CLI entry.
- Create `parser/src/lib/lang.ts` (+ test) — RU/EN detection.
- Modify `parser/src/notion/client.ts`, `parser/src/index.ts`, `parser/src/lib/api.ts`, `parser/src/scripts/import-notion-local.ts`.
- Delete `parser/src/sync/`, `parser/src/scraper/`.

**Env / infra**
- Modify `.env.example`, `parser/.env.example`, `docker-compose.yml`.

---

## Phase A — API

### Task 1: Prisma schema and migration

**Files:**
- Modify: `api/prisma/schema.prisma`
- Create (generated): `api/prisma/migrations/<timestamp>_newsroom_agents/migration.sql`

- [ ] **Step 1: Add enums** — append to `api/prisma/schema.prisma` (after `enum PostCategory`):

```prisma
enum PostOrigin {
  TG
  WEB
  DATA
}

enum Region {
  CIS
  OTHER
}

enum MediaKind {
  PHOTO
  GENERATED
}

enum FestivalTier {
  WHITELIST
  THRESHOLD
  CIS
}

enum SourceMode {
  VERBATIM
  REWRITE
}

enum ResultSource {
  HENDONMOB
  MANUAL
}
```

- [ ] **Step 2: Extend `Player`** — add inside `model Player` (before `createdAt`):

```prisma
  /// Nicknames and spellings used to recognise the player in news ("Иннер", "Kuznetsov")
  aliases        String[]       @default([])
  region         Region?
  isActive       Boolean        @default(true)
  lastActiveAt   DateTime?
  hmAllTimeRank  Int?
  hmCountryRank  Int?
  gpiRank        Int?
  postLinks      PostPlayer[]
  media          MediaAsset[]
```

- [ ] **Step 3: Extend `PlayerResult`** — add inside `model PlayerResult` (before `createdAt`):

```prisma
  /// Hendon Mob result id — lets agents append results without duplicates
  externalId     String?       @unique
  source         ResultSource  @default(MANUAL)
```

- [ ] **Step 4: Extend `Festival`** — add inside `model Festival` (before `events`):

```prisma
  sourceUrl     String?
  hendonmobId   String?       @unique
  venue         String?
  tier          FestivalTier?
  liveCoverage  Boolean       @default(false)
  posts         Post[]
  media         MediaAsset[]
```

- [ ] **Step 5: Extend `Event`** — add inside `model Event` (before `results`):

```prisma
  externalId String?       @unique
  gameType   String?
  guarantee  Float?
  flight     String?
  reEntry    Boolean?
  posts      Post[]
```

- [ ] **Step 6: Extend `MediaSource`** — add inside `model MediaSource` (before `posts`):

```prisma
  mode          SourceMode     @default(VERBATIM)
```

- [ ] **Step 7: Extend `Post` and add `PostPlayer`, `MediaAsset`** — in `model Post` add before `likes`:

```prisma
  origin        PostOrigin   @default(TG)
  title         String?
  titleEn       String?
  sourceUrls    String[]     @default([])
  imageCredit   String?
  festivalId    String?
  festival      Festival?    @relation(fields: [festivalId], references: [id], onDelete: SetNull)
  eventId       String?
  event         Event?       @relation(fields: [eventId], references: [id], onDelete: SetNull)
  players       PostPlayer[]
```

and add `@@index([notionPageId])` next to the other `@@index` lines of `Post`. Then append these models after `model Post`:

```prisma
/// A post can mention several players; it shows up on each of their profiles and feeds.
model PostPlayer {
  postId   String
  playerId String
  post     Post   @relation(fields: [postId], references: [id], onDelete: Cascade)
  player   Player @relation(fields: [playerId], references: [id], onDelete: Cascade)

  @@id([postId, playerId])
  @@index([playerId])
}

/// Media library filled by the photo-editor agent.
model MediaAsset {
  id            String     @id @default(cuid())
  url           String
  sourceUrl     String?
  credit        String?
  kind          MediaKind  @default(PHOTO)
  playerId      String?
  player        Player?    @relation(fields: [playerId], references: [id], onDelete: SetNull)
  festivalId    String?
  festival      Festival?  @relation(fields: [festivalId], references: [id], onDelete: SetNull)
  tags          String[]   @default([])
  width         Int?
  height        Int?
  usedInPostIds String[]   @default([])
  createdAt     DateTime   @default(now())

  @@index([playerId])
  @@index([festivalId])
}
```

- [ ] **Step 8: Validate and create the migration**

Run (repo root): `docker compose -f docker-compose.dev.yml up -d`
Run: `cd api && npx prisma validate && npx prisma migrate dev --name newsroom_agents`
Expected: `Your database is now in sync with your schema.` and a new folder `prisma/migrations/*_newsroom_agents/`. The client is regenerated into `src/generated/prisma`.

- [ ] **Step 9: Type check the existing code against the new client**

Run: `cd api && npx tsc --noEmit`
Expected: no errors (all new fields are optional or defaulted).

- [ ] **Step 10: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations
git commit -m "feat(api): newsroom schema — post origin/title/sources, PostPlayer, MediaAsset, player aliases, result externalId"
```

---

### Task 2: `requireAgentSecret` middleware

**Files:**
- Create: `api/src/middleware/agentSecret.ts`
- Test: `api/src/middleware/agentSecret.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/middleware/agentSecret.test.ts
import { describe, it, expect, beforeEach, vi } from "vitest";
import { requireAgentSecret } from "./agentSecret";

function run(header: string | undefined) {
  const req = { headers: header === undefined ? {} : { "x-agent-secret": header } } as never;
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const next = vi.fn();
  requireAgentSecret(req, res as never, next);
  return { res, next };
}

describe("requireAgentSecret", () => {
  beforeEach(() => {
    process.env.AGENT_SECRET = "agent-secret-123";
    process.env.SYNC_SECRET = "sync-secret-456";
  });

  it("passes with the agent secret", () => {
    const { next, res } = run("agent-secret-123");
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("rejects a missing header", () => {
    const { next, res } = run(undefined);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects the parser's SYNC_SECRET", () => {
    const { next, res } = run("sync-secret-456");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });

  it("rejects everything when AGENT_SECRET is not configured", () => {
    delete process.env.AGENT_SECRET;
    const { next, res } = run("");
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd api && npx vitest run src/middleware/agentSecret.test.ts`
Expected: FAIL — cannot find module `./agentSecret`.

- [ ] **Step 3: Implement**

```ts
// api/src/middleware/agentSecret.ts
import { Request, Response } from "express";
import { timingSafeEqual } from "crypto";

/** Guards /agent/* — only the local newsroom CLI holds AGENT_SECRET (never SYNC_SECRET). */
export function requireAgentSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-agent-secret"];
  const expected = process.env.AGENT_SECRET;

  if (
    !expected ||
    typeof secret !== "string" ||
    secret.length !== expected.length ||
    !timingSafeEqual(Buffer.from(secret), Buffer.from(expected))
  ) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}
```

- [ ] **Step 4: Run the test**

Run: `cd api && npx vitest run src/middleware/agentSecret.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add api/src/middleware/agentSecret.ts api/src/middleware/agentSecret.test.ts
git commit -m "feat(api): requireAgentSecret middleware for /agent/*"
```

---

### Task 3: Typed body parser `parseFields`

**Files:**
- Create: `api/src/lib/fields.ts`
- Test: `api/src/lib/fields.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/fields.test.ts
import { describe, it, expect } from "vitest";
import { parseFields, oneOf } from "./fields";

const spec = {
  name: "string",
  n: "number",
  k: "int",
  on: "bool",
  at: "date",
  tags: "strings",
  mode: oneOf(["A", "B"] as const),
} as const;

describe("parseFields", () => {
  it("keeps only whitelisted, provided fields and converts dates", () => {
    const r = parseFields(
      { name: "x", n: 1.5, k: 2, on: true, at: "2026-11-30T10:00:00Z", tags: ["a"], mode: "B", hack: 1 },
      spec,
    );
    expect(r).toEqual({
      data: { name: "x", n: 1.5, k: 2, on: true, at: new Date("2026-11-30T10:00:00Z"), tags: ["a"], mode: "B" },
    });
  });

  it("passes explicit null through, but null strings[] becomes []", () => {
    expect(parseFields({ name: null, tags: null }, spec)).toEqual({ data: { name: null, tags: [] } });
  });

  it("skips undefined", () => {
    expect(parseFields({}, spec)).toEqual({ data: {} });
  });

  it.each([
    [{ n: "1" }, "n must be a number"],
    [{ k: -1 }, "k must be a non-negative integer"],
    [{ on: "yes" }, "on must be a boolean"],
    [{ at: "nope" }, "at must be an ISO date"],
    [{ tags: ["a", 1] }, "tags must be an array of strings"],
    [{ mode: "C" }, "mode must be one of A, B"],
  ])("rejects %j", (body, error) => {
    expect(parseFields(body, spec)).toEqual({ error });
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd api && npx vitest run src/lib/fields.test.ts`
Expected: FAIL — cannot find module `./fields`.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/fields.ts
export type EnumKind = { enum: readonly string[] };
export type Kind = "string" | "number" | "int" | "bool" | "date" | "strings" | EnumKind;

export function oneOf<T extends readonly string[]>(values: T): { enum: T } {
  return { enum: values };
}

/**
 * Whitelist + type-check a JSON body for the agent API.
 * undefined → skipped (leave as is), null → null (clear), strings[] null → [].
 */
export function parseFields(
  body: Record<string, unknown>,
  spec: Record<string, Kind>,
): { data: Record<string, unknown> } | { error: string } {
  const data: Record<string, unknown> = {};
  for (const [key, kind] of Object.entries(spec)) {
    const value = body[key];
    if (value === undefined) continue;
    if (value === null) {
      data[key] = kind === "strings" ? [] : null;
      continue;
    }
    if (typeof kind === "object") {
      if (typeof value !== "string" || !kind.enum.includes(value)) {
        return { error: `${key} must be one of ${kind.enum.join(", ")}` };
      }
      data[key] = value;
      continue;
    }
    switch (kind) {
      case "string":
        if (typeof value !== "string") return { error: `${key} must be a string` };
        data[key] = value;
        break;
      case "number":
        if (typeof value !== "number" || !Number.isFinite(value)) return { error: `${key} must be a number` };
        data[key] = value;
        break;
      case "int":
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
          return { error: `${key} must be a non-negative integer` };
        }
        data[key] = value;
        break;
      case "bool":
        if (typeof value !== "boolean") return { error: `${key} must be a boolean` };
        data[key] = value;
        break;
      case "date": {
        const d = typeof value === "string" ? new Date(value) : null;
        if (!d || Number.isNaN(d.getTime())) return { error: `${key} must be an ISO date` };
        data[key] = d;
        break;
      }
      case "strings":
        if (!Array.isArray(value) || value.some((v) => typeof v !== "string")) {
          return { error: `${key} must be an array of strings` };
        }
        data[key] = value;
        break;
    }
  }
  return { data };
}
```

- [ ] **Step 4: Run the test**

Run: `cd api && npx vitest run src/lib/fields.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/fields.ts api/src/lib/fields.test.ts
git commit -m "feat(api): parseFields — typed whitelist for agent payloads"
```

---

### Task 4: Slugs

**Files:**
- Create: `api/src/lib/slug.ts`
- Test: `api/src/lib/slug.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/slug.test.ts
import { describe, it, expect } from "vitest";
import { slugify, postSlug } from "./slug";

describe("slugify", () => {
  it("transliterates Russian", () => {
    expect(slugify("Никита Кузнецов выиграл Triton")).toBe("nikita-kuznetsov-vyigral-triton");
  });
  it("drops symbols and collapses dashes", () => {
    expect(slugify("  $25,000 PLO — Six-Max!  ")).toBe("25-000-plo-six-max");
  });
  it("caps length at 60 without a trailing dash", () => {
    const s = slugify("a ".repeat(80));
    expect(s.length).toBeLessThanOrEqual(60);
    expect(s.endsWith("-")).toBe(false);
  });
  it("returns empty string for nothing usable", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("postSlug", () => {
  it("adds the last 6 chars of the Notion page id", () => {
    expect(postSlug("Кленин берёт титул", "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab")).toBe("klenin-beryot-titul-6789ab");
  });
  it("falls back to 'post' when the title has no usable chars", () => {
    expect(postSlug("🔥", "1f2e3d4caaaabbbbcccc0123456789ab")).toBe("post-6789ab");
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd api && npx vitest run src/lib/slug.test.ts`
Expected: FAIL — cannot find module `./slug`.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/slug.ts
const RU: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
};

export function slugify(text: string): string {
  const latin = Array.from(text.toLowerCase()).map((c) => RU[c] ?? c).join("");
  return latin
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Slug for WEB/DATA posts: title + short stable suffix from the Notion page id. */
export function postSlug(title: string, notionPageId: string): string {
  const suffix = notionPageId.replace(/-/g, "").slice(-6);
  return `${slugify(title) || "post"}-${suffix}`;
}
```

- [ ] **Step 4: Run the test**

Run: `cd api && npx vitest run src/lib/slug.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/slug.ts api/src/lib/slug.test.ts
git commit -m "feat(api): slugify with RU transliteration, postSlug"
```

---

### Task 5: Post payload parsing (`agentPost.ts`)

**Files:**
- Create: `api/src/lib/agentPost.ts`
- Test: `api/src/lib/agentPost.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/agentPost.test.ts
import { describe, it, expect } from "vitest";
import { parsePostBody } from "./agentPost";

describe("parsePostBody", () => {
  it("requires notionPageId on create", () => {
    expect(parsePostBody({ text: "x" }, "create")).toEqual({ error: "notionPageId is required" });
  });

  it("requires a title for WEB posts", () => {
    expect(parsePostBody({ notionPageId: "p1", origin: "WEB", text: "x", category: "EVENTS" }, "create")).toEqual({
      error: "title is required for WEB and DATA posts",
    });
  });

  it("splits scalar fields from relation slugs", () => {
    const r = parsePostBody(
      {
        notionPageId: "p1",
        origin: "WEB",
        title: "Заголовок",
        titleEn: "Title",
        text: "текст",
        textEn: "text",
        category: "EVENTS",
        mediaUrls: ["https://s3/x.jpg"],
        sourceUrls: ["https://cardplayer.com/a"],
        imageCredit: "Фото: Triton",
        playerSlugs: ["kuznetsov", "voskoboinikov"],
        festivalSlug: "triton-cyprus-2026",
        date: "2026-11-29T10:00:00Z",
      },
      "create",
    );
    expect(r).toEqual({
      data: {
        notionPageId: "p1",
        origin: "WEB",
        title: "Заголовок",
        titleEn: "Title",
        text: "текст",
        textEn: "text",
        category: "EVENTS",
        mediaUrls: ["https://s3/x.jpg"],
        sourceUrls: ["https://cardplayer.com/a"],
        imageCredit: "Фото: Triton",
      },
      refs: { playerSlugs: ["kuznetsov", "voskoboinikov"], festivalSlug: "triton-cyprus-2026" },
      date: new Date("2026-11-29T10:00:00Z"),
      tg: null,
    });
  });

  it("keeps TG ids for TG posts", () => {
    const r = parsePostBody(
      { notionPageId: "p2", origin: "TG", text: "hi", category: "LIFE", tgChannelId: "123", tgMessageId: "45", mainPlayerSlug: "inner" },
      "create",
    );
    expect("data" in r && r.tg).toEqual({ tgChannelId: "123", tgMessageId: "45" });
    expect("data" in r && r.refs).toEqual({ mainPlayerSlug: "inner" });
  });

  it("rejects an unknown category", () => {
    expect(parsePostBody({ notionPageId: "p", category: "NEWS" }, "create")).toEqual({
      error: "category must be one of EVENTS, EDUCATION, HIGHLIGHTS, OFFLINE, LIFE, ANALYSIS",
    });
  });

  it("allows partial updates with published flag", () => {
    expect(parsePostBody({ published: false }, "update")).toEqual({ data: { published: false }, refs: {}, date: null, tg: null });
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd api && npx vitest run src/lib/agentPost.test.ts`
Expected: FAIL — cannot find module `./agentPost`.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/agentPost.ts
import { parseFields, oneOf } from "./fields";

export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;
export const ORIGINS = ["TG", "WEB", "DATA"] as const;

const POST_FIELDS = {
  notionPageId: "string",
  origin: oneOf(ORIGINS),
  title: "string",
  titleEn: "string",
  text: "string",
  textEn: "string",
  category: oneOf(CATEGORIES),
  mediaUrls: "strings",
  sourceUrls: "strings",
  imageCredit: "string",
  published: "bool",
} as const;

const REF_FIELDS = {
  playerSlugs: "strings",
  mainPlayerSlug: "string",
  mediaSourceSlug: "string",
  festivalSlug: "string",
  eventSlug: "string",
} as const;

export interface PostRefs {
  playerSlugs?: string[];
  mainPlayerSlug?: string | null;
  mediaSourceSlug?: string | null;
  festivalSlug?: string | null;
  eventSlug?: string | null;
}

export interface ParsedPost {
  data: Record<string, unknown>;
  refs: PostRefs;
  date: Date | null;
  tg: { tgChannelId: string; tgMessageId: string } | null;
}

export function parsePostBody(body: Record<string, unknown>, mode: "create" | "update"): ParsedPost | { error: string } {
  const fields = parseFields(body, POST_FIELDS);
  if ("error" in fields) return fields;
  const refs = parseFields(body, REF_FIELDS);
  if ("error" in refs) return refs;
  const extra = parseFields(body, { date: "date", tgChannelId: "string", tgMessageId: "string" });
  if ("error" in extra) return extra;

  const data = fields.data;
  if (mode === "create") {
    if (!data.notionPageId) return { error: "notionPageId is required" };
    const origin = (data.origin as string | undefined) ?? "TG";
    if (origin !== "TG" && !data.title) return { error: "title is required for WEB and DATA posts" };
  }

  const { tgChannelId, tgMessageId, date } = extra.data as { tgChannelId?: string; tgMessageId?: string; date?: Date | null };
  return {
    data,
    refs: refs.data as PostRefs,
    date: date ?? null,
    tg: tgChannelId && tgMessageId ? { tgChannelId, tgMessageId } : null,
  };
}
```

- [ ] **Step 4: Run the test**

Run: `cd api && npx vitest run src/lib/agentPost.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/agentPost.ts api/src/lib/agentPost.test.ts
git commit -m "feat(api): agent post payload parsing"
```

---

### Task 6: `/agent/posts` and `/agent/recent` routes

**Files:**
- Create: `api/src/routes/agent/posts.ts`

- [ ] **Step 1: Implement the router**

```ts
// api/src/routes/agent/posts.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parsePostBody, PostRefs } from "../../lib/agentPost";
import { postSlug } from "../../lib/slug";
import { Prisma } from "../../generated/prisma/client";

const router = Router();

type Tx = Prisma.TransactionClient;

/** Resolve slugs → ids. Unknown slugs are an error so agents never silently lose links. */
async function resolveRefs(tx: Tx, refs: PostRefs) {
  const missing: string[] = [];
  const result: {
    playerIds?: string[];
    playerId?: string | null;
    mediaSourceId?: string | null;
    festivalId?: string | null;
    eventId?: string | null;
  } = {};

  if (refs.playerSlugs !== undefined) {
    const players = await tx.player.findMany({ where: { slug: { in: refs.playerSlugs } }, select: { id: true, slug: true } });
    const found = new Map(players.map((p) => [p.slug, p.id]));
    refs.playerSlugs.forEach((s) => { if (!found.has(s)) missing.push(`player:${s}`); });
    result.playerIds = refs.playerSlugs.map((s) => found.get(s)).filter((id): id is string => !!id);
  }
  const one = async (
    slug: string | null | undefined,
    kind: string,
    find: (slug: string) => Promise<{ id: string } | null>,
  ): Promise<string | null | undefined> => {
    if (slug === undefined) return undefined;
    if (slug === null) return null;
    const row = await find(slug);
    if (!row) missing.push(`${kind}:${slug}`);
    return row?.id ?? null;
  };
  result.playerId = await one(refs.mainPlayerSlug, "player", (slug) => tx.player.findUnique({ where: { slug }, select: { id: true } }));
  result.mediaSourceId = await one(refs.mediaSourceSlug, "mediaSource", (slug) => tx.mediaSource.findUnique({ where: { slug }, select: { id: true } }));
  result.festivalId = await one(refs.festivalSlug, "festival", (slug) => tx.festival.findUnique({ where: { slug }, select: { id: true } }));
  result.eventId = await one(refs.eventSlug, "event", (slug) => tx.event.findUnique({ where: { slug }, select: { id: true } }));
  return { missing, ...result };
}

function relationData(r: Awaited<ReturnType<typeof resolveRefs>>) {
  const d: Record<string, unknown> = {};
  if (r.playerId !== undefined) d.playerId = r.playerId;
  if (r.mediaSourceId !== undefined) d.mediaSourceId = r.mediaSourceId;
  if (r.festivalId !== undefined) d.festivalId = r.festivalId;
  if (r.eventId !== undefined) d.eventId = r.eventId;
  return d;
}

async function setPlayers(tx: Tx, postId: string, playerIds: string[] | undefined) {
  if (playerIds === undefined) return;
  await tx.postPlayer.deleteMany({ where: { postId } });
  if (playerIds.length) {
    await tx.postPlayer.createMany({ data: playerIds.map((playerId) => ({ postId, playerId })), skipDuplicates: true });
  }
}

const fullInclude = {
  players: { select: { player: { select: { slug: true } } } },
  player: { select: { slug: true } },
  mediaSource: { select: { slug: true } },
  festival: { select: { slug: true } },
  event: { select: { slug: true } },
} as const;

// POST /agent/posts — publish or republish (upsert by notionPageId; legacy TG posts matched by TG slug)
router.post("/posts", asyncHandler(async (req, res) => {
  const parsed = parsePostBody(req.body ?? {}, "create");
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const { data, refs, date, tg } = parsed;
  const notionPageId = data.notionPageId as string;
  const origin = (data.origin as string | undefined) ?? "TG";

  const result = await prisma.$transaction(async (tx) => {
    const resolved = await resolveRefs(tx, refs);
    if (resolved.missing.length) return { error: `unknown: ${resolved.missing.join(", ")}` };

    const tgSlug = tg ? `tg-${tg.tgChannelId}-${tg.tgMessageId}` : null;
    const existing =
      (await tx.post.findFirst({ where: { notionPageId }, select: { id: true, slug: true } })) ??
      (tgSlug ? await tx.post.findUnique({ where: { slug: tgSlug }, select: { id: true, slug: true } }) : null);

    const scalar = { ...data, published: data.published ?? true, ...relationData(resolved) };
    if (existing) {
      const post = await tx.post.update({ where: { id: existing.id }, data: scalar, select: { id: true, slug: true } });
      await setPlayers(tx, post.id, resolved.playerIds);
      return { post, created: false };
    }

    const slug = tgSlug ?? postSlug((data.title as string) ?? "", notionPageId);
    const post = await tx.post.create({
      data: {
        ...scalar,
        slug,
        origin: origin as "TG" | "WEB" | "DATA",
        category: (data.category as never) ?? "LIFE",
        ...(tg ?? {}),
        ...(date ? { createdAt: date } : {}),
      } as Prisma.PostUncheckedCreateInput,
      select: { id: true, slug: true },
    });
    await setPlayers(tx, post.id, resolved.playerIds);
    return { post, created: true };
  });

  if ("error" in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.status(result.created ? 201 : 200).json({ id: result.post.id, slug: result.post.slug, created: result.created });
}));

// PATCH /agent/posts/:slug — partial edit; published:false hides the post
router.patch("/posts/:slug", asyncHandler(async (req, res) => {
  const parsed = parsePostBody(req.body ?? {}, "update");
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const slug = req.params.slug as string;
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.post.findUnique({ where: { slug }, select: { id: true } });
    if (!existing) return { status: 404 as const, error: "Post not found" };
    const resolved = await resolveRefs(tx, parsed.refs);
    if (resolved.missing.length) return { status: 400 as const, error: `unknown: ${resolved.missing.join(", ")}` };
    const { notionPageId: _ignored, ...data } = parsed.data;
    await tx.post.update({ where: { id: existing.id }, data: { ...data, ...relationData(resolved) } });
    await setPlayers(tx, existing.id, resolved.playerIds);
    return { status: 200 as const };
  });
  if (result.status !== 200) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ slug, ok: true });
}));

// GET /agent/posts/:slug — full post including hidden ones
router.get("/posts/:slug", asyncHandler(async (req, res) => {
  const post = await prisma.post.findUnique({ where: { slug: req.params.slug as string }, include: fullInclude });
  if (!post) {
    res.status(404).json({ error: "Post not found" });
    return;
  }
  const { players, player, mediaSource, festival, event, ...rest } = post;
  res.json({
    ...rest,
    playerSlugs: players.map((p) => p.player.slug),
    mainPlayerSlug: player?.slug ?? null,
    mediaSourceSlug: mediaSource?.slug ?? null,
    festivalSlug: festival?.slug ?? null,
    eventSlug: event?.slug ?? null,
  });
}));

// GET /agent/recent?hours=72 — compact list of published posts for duplicate checks
router.get("/recent", asyncHandler(async (req, res) => {
  const hours = Math.max(1, Math.min(parseInt(String(req.query.hours ?? "72"), 10) || 72, 24 * 30));
  const since = new Date(Date.now() - hours * 3600_000);
  const posts = await prisma.post.findMany({
    where: { published: true, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    select: {
      slug: true, origin: true, title: true, text: true, sourceUrls: true, createdAt: true,
      players: { select: { player: { select: { slug: true } } } },
      player: { select: { slug: true } },
    },
  });
  res.json(posts.map((p) => ({
    slug: p.slug,
    origin: p.origin,
    title: p.title,
    excerpt: (p.text ?? "").slice(0, 200),
    sourceUrls: p.sourceUrls,
    playerSlugs: [...new Set([...p.players.map((x) => x.player.slug), ...(p.player ? [p.player.slug] : [])])],
    createdAt: p.createdAt,
  })));
}));

export default router;
```

- [ ] **Step 2: Type check**

Run: `cd api && npx tsc --noEmit`
Expected: no errors. (The router is mounted in Task 10; smoke-tested in Task 10 Step 6.)

- [ ] **Step 3: Commit**

```bash
git add api/src/routes/agent/posts.ts
git commit -m "feat(api): /agent/posts upsert/patch/get and /agent/recent"
```

---

### Task 7: Player payloads and result dedupe (`agentPlayers.ts`)

**Files:**
- Create: `api/src/lib/agentPlayers.ts`
- Test: `api/src/lib/agentPlayers.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// api/src/lib/agentPlayers.test.ts
import { describe, it, expect } from "vitest";
import { parsePlayerBody, parseResults, manualResultKey, mergeAliases } from "./agentPlayers";

describe("parsePlayerBody", () => {
  it("requires nameEn on create", () => {
    expect(parsePlayerBody({ nameRu: "Никита" }, "create")).toEqual({ error: "nameEn is required" });
  });
  it("accepts the full field set", () => {
    const r = parsePlayerBody(
      { nameEn: "Nikita Kuznetsov", aliases: ["Иннер"], region: "CIS", isActive: true, gpiRank: 86, tgChannel: "inner", hendonmobId: "556446" },
      "create",
    );
    expect(r).toEqual({
      data: { nameEn: "Nikita Kuznetsov", aliases: ["Иннер"], region: "CIS", isActive: true, gpiRank: 86, tgChannel: "inner", hendonmobId: "556446" },
    });
  });
  it("rejects a bad region", () => {
    expect(parsePlayerBody({ region: "EU" }, "update")).toEqual({ error: "region must be one of CIS, OTHER" });
  });
});

describe("parseResults", () => {
  it("parses a list and defaults source by externalId", () => {
    const r = parseResults([
      { externalId: "hm-1", position: 1, prize: 481000, currency: "USD", date: "2026-11-29", tournamentName: "$25K PLO", seriesName: "Triton" },
      { position: 3, prize: 1000, currency: "EUR", date: "2026-01-02", tournamentName: "Main" },
    ]);
    expect(r).toEqual({
      results: [
        { externalId: "hm-1", source: "HENDONMOB", position: 1, prize: 481000, currency: "USD", date: new Date("2026-11-29"), tournamentName: "$25K PLO", seriesName: "Triton", country: null, eventSlug: null },
        { externalId: null, source: "MANUAL", position: 3, prize: 1000, currency: "EUR", date: new Date("2026-01-02"), tournamentName: "Main", seriesName: null, country: null, eventSlug: null },
      ],
    });
  });
  it("requires tournamentName", () => {
    expect(parseResults([{ position: 1 }])).toEqual({ error: "results[0].tournamentName is required" });
  });
  it("requires an array", () => {
    expect(parseResults("x")).toEqual({ error: "results must be an array" });
  });
});

describe("manualResultKey", () => {
  it("matches the same result regardless of case and spacing", () => {
    const a = manualResultKey({ date: new Date("2026-11-29T00:00:00Z"), tournamentName: "  $25K  PLO ", position: 1 });
    const b = manualResultKey({ date: new Date("2026-11-29T18:00:00Z"), tournamentName: "$25k plo", position: 1 });
    expect(a).toBe(b);
  });
});

describe("mergeAliases", () => {
  it("unions aliases and adds the removed player's names, without the kept player's own names", () => {
    expect(
      mergeAliases(
        { nameEn: "Nikita Kuznetsov", nameRu: "Никита Кузнецов", aliases: ["Иннер"] },
        { nameEn: "N. Kuznetsov", nameRu: "Никита Кузнецов", aliases: ["inner", "Иннер"] },
      ),
    ).toEqual(["Иннер", "inner", "N. Kuznetsov"]);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd api && npx vitest run src/lib/agentPlayers.test.ts`
Expected: FAIL — cannot find module `./agentPlayers`.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/agentPlayers.ts
import { parseFields, oneOf } from "./fields";

export const PLAYER_FIELDS = {
  nameEn: "string",
  nameRu: "string",
  country: "string",
  flagEmoji: "string",
  city: "string",
  photoUrl: "string",
  bio: "string",
  bioRu: "string",
  aliases: "strings",
  region: oneOf(["CIS", "OTHER"] as const),
  isActive: "bool",
  lastActiveAt: "date",
  totalLive: "number",
  totalOnline: "number",
  bestCash: "number",
  titles: "int",
  hmAllTimeRank: "int",
  hmCountryRank: "int",
  gpiRank: "int",
  hendonmobId: "string",
  hendonmobUrl: "string",
  tgChannel: "string",
  twitchChannel: "string",
  youtubeChannel: "string",
} as const;

export function parsePlayerBody(body: Record<string, unknown>, mode: "create" | "update") {
  const r = parseFields(body, PLAYER_FIELDS);
  if ("error" in r) return r;
  if (mode === "create" && !r.data.nameEn) return { error: "nameEn is required" };
  return r;
}

export interface ResultInput {
  externalId: string | null;
  source: "HENDONMOB" | "MANUAL";
  position: number | null;
  prize: number | null;
  currency: string;
  date: Date | null;
  tournamentName: string;
  seriesName: string | null;
  country: string | null;
  eventSlug: string | null;
}

const RESULT_FIELDS = {
  externalId: "string",
  source: oneOf(["HENDONMOB", "MANUAL"] as const),
  position: "int",
  prize: "number",
  currency: "string",
  date: "date",
  tournamentName: "string",
  seriesName: "string",
  country: "string",
  eventSlug: "string",
} as const;

export function parseResults(raw: unknown): { results: ResultInput[] } | { error: string } {
  if (!Array.isArray(raw)) return { error: "results must be an array" };
  const results: ResultInput[] = [];
  for (let i = 0; i < raw.length; i++) {
    const r = parseFields((raw[i] ?? {}) as Record<string, unknown>, RESULT_FIELDS);
    if ("error" in r) return { error: `results[${i}].${r.error}` };
    const d = r.data as Partial<ResultInput>;
    if (!d.tournamentName) return { error: `results[${i}].tournamentName is required` };
    results.push({
      externalId: d.externalId ?? null,
      source: d.source ?? (d.externalId ? "HENDONMOB" : "MANUAL"),
      position: d.position ?? null,
      prize: d.prize ?? null,
      currency: d.currency ?? "USD",
      date: d.date ?? null,
      tournamentName: d.tournamentName,
      seriesName: d.seriesName ?? null,
      country: d.country ?? null,
      eventSlug: d.eventSlug ?? null,
    });
  }
  return { results };
}

/** Identity of a result without externalId: same day + same tournament + same place. */
export function manualResultKey(r: { date: Date | null; tournamentName: string | null; position: number | null }): string {
  const day = r.date ? r.date.toISOString().slice(0, 10) : "";
  const name = (r.tournamentName ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  return `${day}|${name}|${r.position ?? ""}`;
}

type Names = { nameEn: string; nameRu: string | null; aliases: string[] };

/** Aliases for the kept player after merging `removed` into it. */
export function mergeAliases(keep: Names, removed: Names): string[] {
  const own = new Set([keep.nameEn, keep.nameRu].filter(Boolean).map((s) => s!.toLowerCase()));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const a of [...keep.aliases, ...removed.aliases, removed.nameEn, removed.nameRu ?? ""]) {
    const key = a.toLowerCase();
    if (!a || own.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}
```

- [ ] **Step 4: Run the test**

Run: `cd api && npx vitest run src/lib/agentPlayers.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add api/src/lib/agentPlayers.ts api/src/lib/agentPlayers.test.ts
git commit -m "feat(api): agent player/result payload parsing, result dedupe key, alias merge"
```

---

### Task 8: `/agent/players` routes

**Files:**
- Create: `api/src/routes/agent/players.ts`

- [ ] **Step 1: Implement**

```ts
// api/src/routes/agent/players.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parsePlayerBody, parseResults, manualResultKey, mergeAliases } from "../../lib/agentPlayers";
import { slugify } from "../../lib/slug";
import { Prisma } from "../../generated/prisma/client";

const router = Router();

// GET /agent/players — index for matching names in news
router.get("/players", asyncHandler(async (_req, res) => {
  const players = await prisma.player.findMany({
    orderBy: { nameEn: "asc" },
    select: {
      slug: true, nameEn: true, nameRu: true, aliases: true, country: true, region: true,
      isActive: true, hendonmobId: true, tgChannel: true, photoUrl: true,
    },
  });
  res.json(players);
}));

// POST /agent/players — upsert by hendonmobId, else by slug (given or from nameEn)
router.post("/players", asyncHandler(async (req, res) => {
  const parsed = parsePlayerBody(req.body ?? {}, "create");
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const data = parsed.data as Record<string, unknown> & { nameEn: string; hendonmobId?: string | null };
  const wantedSlug = typeof req.body?.slug === "string" && req.body.slug ? req.body.slug : slugify(data.nameEn);
  if (!wantedSlug) {
    res.status(400).json({ error: "cannot build a slug from nameEn" });
    return;
  }

  const byHm = data.hendonmobId ? await prisma.player.findUnique({ where: { hendonmobId: data.hendonmobId } }) : null;
  const existing = byHm ?? (await prisma.player.findUnique({ where: { slug: wantedSlug } }));
  if (existing) {
    const player = await prisma.player.update({ where: { id: existing.id }, data, select: { slug: true } });
    res.json({ slug: player.slug, created: false });
    return;
  }

  let slug = wantedSlug;
  for (let i = 2; await prisma.player.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${wantedSlug}-${i}`;
  const player = await prisma.player.create({ data: { ...data, slug } as Prisma.PlayerUncheckedCreateInput, select: { slug: true } });
  res.status(201).json({ slug: player.slug, created: true });
}));

// PATCH /agent/players/:slug — partial update (tgChannel, hendonmobId, names, aliases...)
router.patch("/players/:slug", asyncHandler(async (req, res) => {
  const parsed = parsePlayerBody(req.body ?? {}, "update");
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.player.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  await prisma.player.update({ where: { slug }, data: parsed.data });
  res.json({ slug, ok: true });
}));

// POST /agent/players/:slug/results { results: [...] } — append/update, never deletes
router.post("/players/:slug/results", asyncHandler(async (req, res) => {
  const parsed = parseResults(req.body?.results);
  if ("error" in parsed) {
    res.status(400).json({ error: parsed.error });
    return;
  }
  const player = await prisma.player.findUnique({ where: { slug: req.params.slug as string }, select: { id: true } });
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  const eventSlugs = [...new Set(parsed.results.map((r) => r.eventSlug).filter((s): s is string => !!s))];
  const events = await prisma.event.findMany({ where: { slug: { in: eventSlugs } }, select: { id: true, slug: true } });
  const eventIds = new Map(events.map((e) => [e.slug, e.id]));

  const manual = await prisma.playerResult.findMany({
    where: { playerId: player.id, externalId: null },
    select: { id: true, date: true, tournamentName: true, position: true },
  });
  const manualByKey = new Map(manual.map((m) => [manualResultKey(m), m.id]));

  let created = 0;
  let updated = 0;
  for (const r of parsed.results) {
    const { eventSlug, ...rest } = r;
    const data = { ...rest, playerId: player.id, eventId: eventSlug ? eventIds.get(eventSlug) ?? null : null };
    if (r.externalId) {
      const before = await prisma.playerResult.findUnique({ where: { externalId: r.externalId }, select: { id: true } });
      // A manual row for the same result gets adopted instead of duplicated
      const adoptId = before ? null : manualByKey.get(manualResultKey(r));
      if (before || adoptId) {
        await prisma.playerResult.update({ where: { id: before?.id ?? adoptId! }, data });
        updated++;
      } else {
        await prisma.playerResult.create({ data });
        created++;
      }
      continue;
    }
    const sameId = manualByKey.get(manualResultKey(r));
    if (sameId) {
      await prisma.playerResult.update({ where: { id: sameId }, data });
      updated++;
    } else {
      await prisma.playerResult.create({ data });
      created++;
    }
  }
  res.json({ created, updated });
}));

// DELETE /agent/players/:slug/results?source=HENDONMOB — used when the Hendon Mob link was wrong
router.delete("/players/:slug/results", asyncHandler(async (req, res) => {
  const source = req.query.source;
  if (source !== "HENDONMOB" && source !== "MANUAL") {
    res.status(400).json({ error: "source must be HENDONMOB or MANUAL" });
    return;
  }
  const player = await prisma.player.findUnique({ where: { slug: req.params.slug as string }, select: { id: true } });
  if (!player) {
    res.status(404).json({ error: "Player not found" });
    return;
  }
  const { count } = await prisma.playerResult.deleteMany({ where: { playerId: player.id, source } });
  res.json({ deleted: count });
}));

// POST /agent/players/merge { keep, remove } — move everything to `keep`, delete `remove`
router.post("/players/merge", asyncHandler(async (req, res) => {
  const { keep, remove } = (req.body ?? {}) as { keep?: string; remove?: string };
  if (!keep || !remove || keep === remove) {
    res.status(400).json({ error: "keep and remove must be two different slugs" });
    return;
  }
  const [k, r] = await Promise.all([
    prisma.player.findUnique({ where: { slug: keep } }),
    prisma.player.findUnique({ where: { slug: remove } }),
  ]);
  if (!k || !r) {
    res.status(404).json({ error: `not found: ${[!k && keep, !r && remove].filter(Boolean).join(", ")}` });
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.post.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    const links = await tx.postPlayer.findMany({ where: { playerId: r.id }, select: { postId: true } });
    if (links.length) {
      await tx.postPlayer.createMany({ data: links.map((l) => ({ postId: l.postId, playerId: k.id })), skipDuplicates: true });
    }
    await tx.postPlayer.deleteMany({ where: { playerId: r.id } });
    await tx.playerResult.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    const keptSubs = await tx.subscription.findMany({ where: { playerId: k.id }, select: { userId: true } });
    await tx.subscription.deleteMany({ where: { playerId: r.id, userId: { in: keptSubs.map((s) => s.userId) } } });
    await tx.subscription.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.story.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.stream.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    await tx.mediaAsset.updateMany({ where: { playerId: r.id }, data: { playerId: k.id } });
    const account = await tx.user.findUnique({ where: { playerId: r.id }, select: { id: true } });
    const keptAccount = await tx.user.findUnique({ where: { playerId: k.id }, select: { id: true } });
    if (account && !keptAccount) await tx.user.update({ where: { id: account.id }, data: { playerId: k.id } });

    await tx.player.delete({ where: { id: r.id } });
    await tx.player.update({
      where: { id: k.id },
      data: {
        aliases: mergeAliases(k, r),
        nameRu: k.nameRu ?? r.nameRu,
        hendonmobId: k.hendonmobId ?? r.hendonmobId,
        hendonmobUrl: k.hendonmobUrl ?? r.hendonmobUrl,
        tgChannel: k.tgChannel ?? r.tgChannel,
        twitchChannel: k.twitchChannel ?? r.twitchChannel,
        youtubeChannel: k.youtubeChannel ?? r.youtubeChannel,
        photoUrl: k.photoUrl ?? r.photoUrl,
      },
    });
  });
  res.json({ slug: keep, merged: remove });
}));

export default router;
```

Note: `player.delete` happens before copying `hendonmobId` to `keep` because the field is unique; the deleted row frees the value.

- [ ] **Step 2: Type check**

Run: `cd api && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add api/src/routes/agent/players.ts
git commit -m "feat(api): /agent/players index/upsert/patch, results append, merge"
```

---

### Task 9: `/agent/festivals`, `/agent/media`, `/agent/state`, `/agent/channels`, `/agent/media-sources`

**Files:**
- Create: `api/src/routes/agent/festivals.ts`
- Create: `api/src/routes/agent/media.ts`
- Create: `api/src/routes/agent/state.ts`
- Create: `api/src/routes/agent/channels.ts`
- Create: `api/src/routes/agent/mediaSources.ts`

- [ ] **Step 1: Festivals**

```ts
// api/src/routes/agent/festivals.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parseFields, oneOf } from "../../lib/fields";
import { Prisma } from "../../generated/prisma/client";

const router = Router();
const STATUS = oneOf(["UPCOMING", "ONGOING", "FINISHED"] as const);

const FESTIVAL_FIELDS = {
  nameEn: "string", nameRu: "string", series: "string", location: "string", country: "string",
  startDate: "date", endDate: "date", status: STATUS, coverUrl: "string", guarantee: "number",
  guaranteeCurrency: "string", playersLeft: "int", sourceUrl: "string", hendonmobId: "string",
  venue: "string", tier: oneOf(["WHITELIST", "THRESHOLD", "CIS"] as const), liveCoverage: "bool",
} as const;

const EVENT_FIELDS = {
  externalId: "string", nameEn: "string", nameRu: "string", startDate: "date", endDate: "date",
  buyIn: "number", currency: "string", status: STATUS, prizePool: "number", entries: "int",
  gameType: "string", guarantee: "number", flight: "string", reEntry: "bool",
} as const;

// POST /agent/festivals { festival: {slug, ...}, events?: [{slug, externalId?, ...}] }
router.post("/festivals", asyncHandler(async (req, res) => {
  const { festival, events = [] } = (req.body ?? {}) as { festival?: Record<string, unknown>; events?: Record<string, unknown>[] };
  if (!festival || typeof festival.slug !== "string" || !festival.slug) {
    res.status(400).json({ error: "festival.slug is required" });
    return;
  }
  const f = parseFields(festival, FESTIVAL_FIELDS);
  if ("error" in f) {
    res.status(400).json({ error: `festival.${f.error}` });
    return;
  }
  if (!Array.isArray(events)) {
    res.status(400).json({ error: "events must be an array" });
    return;
  }
  const parsedEvents: { slug: string; data: Record<string, unknown> }[] = [];
  for (let i = 0; i < events.length; i++) {
    const e = parseFields(events[i] ?? {}, EVENT_FIELDS);
    if ("error" in e) {
      res.status(400).json({ error: `events[${i}].${e.error}` });
      return;
    }
    if (typeof events[i]?.slug !== "string") {
      res.status(400).json({ error: `events[${i}].slug is required` });
      return;
    }
    parsedEvents.push({ slug: events[i].slug as string, data: e.data });
  }

  const slug = festival.slug;
  const existing = await prisma.festival.findUnique({ where: { slug }, select: { id: true } });
  if (!existing && !f.data.nameEn) {
    res.status(400).json({ error: "festival.nameEn is required for a new festival" });
    return;
  }
  const fest = existing
    ? await prisma.festival.update({ where: { slug }, data: f.data, select: { id: true } })
    : await prisma.festival.create({ data: { ...f.data, slug } as Prisma.FestivalUncheckedCreateInput, select: { id: true } });

  let eventsUpserted = 0;
  for (const ev of parsedEvents) {
    const byExternal = ev.data.externalId
      ? await prisma.event.findUnique({ where: { externalId: ev.data.externalId as string }, select: { id: true } })
      : null;
    const bySlug = byExternal ?? (await prisma.event.findUnique({ where: { slug: ev.slug }, select: { id: true } }));
    const data = { ...ev.data, festivalId: fest.id, series: (f.data.series as string | undefined) ?? undefined };
    if (bySlug) await prisma.event.update({ where: { id: bySlug.id }, data });
    else {
      if (!ev.data.nameEn) {
        res.status(400).json({ error: `event ${ev.slug}: nameEn is required for a new event` });
        return;
      }
      await prisma.event.create({ data: { ...data, slug: ev.slug } as Prisma.EventUncheckedCreateInput });
    }
    eventsUpserted++;
  }
  res.status(existing ? 200 : 201).json({ slug, created: !existing, eventsUpserted });
}));

// PATCH /agent/festivals/:slug — status, totals, liveCoverage...
router.patch("/festivals/:slug", asyncHandler(async (req, res) => {
  const f = parseFields(req.body ?? {}, FESTIVAL_FIELDS);
  if ("error" in f) {
    res.status(400).json({ error: f.error });
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.festival.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    res.status(404).json({ error: "Festival not found" });
    return;
  }
  await prisma.festival.update({ where: { slug }, data: f.data });
  res.json({ slug, ok: true });
}));

// GET /agent/festivals?liveCoverage=true — for the orchestrator's live mode
router.get("/festivals", asyncHandler(async (req, res) => {
  const live = req.query.liveCoverage === "true";
  const list = await prisma.festival.findMany({
    where: live ? { liveCoverage: true } : {},
    orderBy: { startDate: "asc" },
    select: { slug: true, nameEn: true, startDate: true, endDate: true, status: true, tier: true, liveCoverage: true, sourceUrl: true, hendonmobId: true },
  });
  res.json(list);
}));

export default router;
```

- [ ] **Step 2: Media**

```ts
// api/src/routes/agent/media.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { parseFields, oneOf } from "../../lib/fields";

const router = Router();

const MEDIA_FIELDS = {
  url: "string", sourceUrl: "string", credit: "string", kind: oneOf(["PHOTO", "GENERATED"] as const),
  tags: "strings", width: "int", height: "int", usedInPostIds: "strings",
} as const;

// GET /agent/media?player=slug&festival=slug&tag=x&limit=20
router.get("/media", asyncHandler(async (req, res) => {
  const { player, festival, tag } = req.query as Record<string, string | undefined>;
  const take = Math.max(1, Math.min(parseInt(String(req.query.limit ?? "20"), 10) || 20, 100));
  const items = await prisma.mediaAsset.findMany({
    where: {
      ...(player ? { player: { slug: player } } : {}),
      ...(festival ? { festival: { slug: festival } } : {}),
      ...(tag ? { tags: { has: tag } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    include: { player: { select: { slug: true } }, festival: { select: { slug: true } } },
  });
  res.json(items.map(({ player: p, festival: f, ...m }) => ({ ...m, playerSlug: p?.slug ?? null, festivalSlug: f?.slug ?? null })));
}));

// POST /agent/media { url, playerSlug?, festivalSlug?, ... }
router.post("/media", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const m = parseFields(body, MEDIA_FIELDS);
  if ("error" in m) {
    res.status(400).json({ error: m.error });
    return;
  }
  if (!m.data.url) {
    res.status(400).json({ error: "url is required" });
    return;
  }
  const player = typeof body.playerSlug === "string" ? await prisma.player.findUnique({ where: { slug: body.playerSlug }, select: { id: true } }) : null;
  const festival = typeof body.festivalSlug === "string" ? await prisma.festival.findUnique({ where: { slug: body.festivalSlug }, select: { id: true } }) : null;
  if (typeof body.playerSlug === "string" && !player) {
    res.status(400).json({ error: `unknown player:${body.playerSlug}` });
    return;
  }
  if (typeof body.festivalSlug === "string" && !festival) {
    res.status(400).json({ error: `unknown festival:${body.festivalSlug}` });
    return;
  }
  const asset = await prisma.mediaAsset.create({
    data: { ...(m.data as { url: string }), playerId: player?.id ?? null, festivalId: festival?.id ?? null },
    select: { id: true, url: true },
  });
  res.status(201).json(asset);
}));

export default router;
```

- [ ] **Step 3: State**

```ts
// api/src/routes/agent/state.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";

const router = Router();
const KEY_RE = /^[a-z0-9_:.@-]{1,120}$/i;

router.get("/state/:key", asyncHandler(async (req, res) => {
  const key = req.params.key as string;
  if (!KEY_RE.test(key)) {
    res.status(400).json({ error: "bad key" });
    return;
  }
  const row = await prisma.config.findUnique({ where: { key } });
  if (!row) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ key, value: row.value });
}));

router.put("/state/:key", asyncHandler(async (req, res) => {
  const key = req.params.key as string;
  const { value } = (req.body ?? {}) as { value?: unknown };
  if (!KEY_RE.test(key) || typeof value !== "string") {
    res.status(400).json({ error: "bad key or value (value must be a string)" });
    return;
  }
  await prisma.config.upsert({ where: { key }, create: { key, value }, update: { value } });
  res.json({ ok: true });
}));

export default router;
```

- [ ] **Step 4: Channels**

```ts
// api/src/routes/agent/channels.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { oneOf, parseFields } from "../../lib/fields";

const router = Router();
const clean = (u: string) => u.replace(/^@/, "").trim().toLowerCase();

/**
 * POST /agent/channels
 * { username, playerSlug } → channel belongs to the player
 * { username, mediaSource: { slug, name?, avatarUrl?, description?, mode? } } → channel belongs to a media source
 * movePosts: true → posts of the previous owner from this channel move to the new owner
 */
router.post("/channels", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as { username?: string; playerSlug?: string; mediaSource?: Record<string, unknown>; movePosts?: boolean };
  if (!body.username || (!body.playerSlug && !body.mediaSource) || (body.playerSlug && body.mediaSource)) {
    res.status(400).json({ error: "username and exactly one of playerSlug / mediaSource are required" });
    return;
  }
  const username = clean(body.username);
  const ms = body.mediaSource
    ? parseFields(body.mediaSource, { name: "string", avatarUrl: "string", description: "string", mode: oneOf(["VERBATIM", "REWRITE"] as const) })
    : null;
  if (ms && "error" in ms) {
    res.status(400).json({ error: `mediaSource.${ms.error}` });
    return;
  }

  const result = await prisma.$transaction(async (tx) => {
    const prevPlayer = await tx.player.findFirst({ where: { tgChannel: username }, select: { id: true } });
    const prevSource = await tx.mediaSource.findUnique({ where: { tgChannel: username }, select: { id: true } });

    let owner: { playerId?: string; mediaSourceId?: string };
    if (body.playerSlug) {
      const player = await tx.player.findUnique({ where: { slug: body.playerSlug }, select: { id: true } });
      if (!player) return { error: `unknown player:${body.playerSlug}` };
      if (prevSource) await tx.mediaSource.update({ where: { id: prevSource.id }, data: { tgChannel: null } });
      if (prevPlayer && prevPlayer.id !== player.id) await tx.player.update({ where: { id: prevPlayer.id }, data: { tgChannel: null } });
      await tx.player.update({ where: { id: player.id }, data: { tgChannel: username } });
      owner = { playerId: player.id };
    } else {
      const slug = body.mediaSource!.slug;
      if (typeof slug !== "string" || !slug) return { error: "mediaSource.slug is required" };
      if (prevPlayer) await tx.player.update({ where: { id: prevPlayer.id }, data: { tgChannel: null } });
      if (prevSource) {
        const other = await tx.mediaSource.findUnique({ where: { slug }, select: { id: true } });
        if (!other || other.id !== prevSource.id) await tx.mediaSource.update({ where: { id: prevSource.id }, data: { tgChannel: null } });
      }
      const data = { ...(ms && "data" in ms ? ms.data : {}), tgChannel: username, active: true };
      const existing = await tx.mediaSource.findUnique({ where: { slug }, select: { id: true } });
      const source = existing
        ? await tx.mediaSource.update({ where: { slug }, data, select: { id: true } })
        : await tx.mediaSource.create({ data: { ...data, slug, name: (data as { name?: string }).name ?? username }, select: { id: true } });
      owner = { mediaSourceId: source.id };
    }

    let movedPosts = 0;
    if (body.movePosts) {
      const channelPosts = { slug: { startsWith: "tg-" }, OR: [{ playerId: prevPlayer?.id ?? "-" }, { mediaSourceId: prevSource?.id ?? "-" }] };
      const moved = await tx.post.updateMany({
        where: channelPosts,
        data: owner.playerId ? { playerId: owner.playerId, mediaSourceId: null } : { mediaSourceId: owner.mediaSourceId!, playerId: null },
      });
      movedPosts = moved.count;
    }
    return { ok: true as const, movedPosts };
  });

  if ("error" in result) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ username, ...result });
}));

// DELETE /agent/channels/:username — stop reading the channel; published posts stay
router.delete("/channels/:username", asyncHandler(async (req, res) => {
  const username = clean(req.params.username as string);
  const players = await prisma.player.updateMany({ where: { tgChannel: username }, data: { tgChannel: null } });
  const sources = await prisma.mediaSource.updateMany({ where: { tgChannel: username }, data: { active: false } });
  res.json({ username, players: players.count, mediaSources: sources.count });
}));

export default router;
```

Note on `movePosts`: Post has no channel username column, so the move covers TG posts (`tg-` slugs) of the previous owner. A previous owner with several channels is not a case in this project (Player has one `tgChannel`).

- [ ] **Step 5: Media sources**

```ts
// api/src/routes/agent/mediaSources.ts
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { asyncHandler } from "../../lib/asyncHandler";
import { oneOf, parseFields } from "../../lib/fields";

const router = Router();

router.get("/media-sources", asyncHandler(async (_req, res) => {
  res.json(await prisma.mediaSource.findMany({
    orderBy: { name: "asc" },
    select: { slug: true, name: true, tgChannel: true, mode: true, active: true, avatarUrl: true },
  }));
}));

router.patch("/media-sources/:slug", asyncHandler(async (req, res) => {
  const f = parseFields(req.body ?? {}, {
    name: "string", avatarUrl: "string", description: "string", active: "bool",
    mode: oneOf(["VERBATIM", "REWRITE"] as const),
  });
  if ("error" in f) {
    res.status(400).json({ error: f.error });
    return;
  }
  const slug = req.params.slug as string;
  const exists = await prisma.mediaSource.findUnique({ where: { slug }, select: { id: true } });
  if (!exists) {
    res.status(404).json({ error: "Media source not found" });
    return;
  }
  await prisma.mediaSource.update({ where: { slug }, data: f.data });
  res.json({ slug, ok: true });
}));

export default router;
```

- [ ] **Step 6: Type check**

Run: `cd api && npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add api/src/routes/agent
git commit -m "feat(api): /agent festivals, media, state, channels, media-sources"
```

---

### Task 10: Mount `/agent`, remove old write endpoints, PostPlayer in public reads

**Files:**
- Create: `api/src/routes/agent/index.ts`
- Modify: `api/src/index.ts`
- Delete: `api/src/routes/sync.ts`
- Modify: `api/src/routes/players.ts` (remove `/scrape`, `/scrape/results`; profile posts via PostPlayer)
- Modify: `api/src/routes/festivals.ts` (remove `POST /sync`)
- Modify: `api/src/routes/events.ts` (remove `POST /sync`)
- Modify: `api/src/routes/posts.ts` (playerId and favorites filters include PostPlayer; include players)

- [ ] **Step 1: Agent router**

```ts
// api/src/routes/agent/index.ts
import { Router } from "express";
import { requireAgentSecret } from "../../middleware/agentSecret";
import posts from "./posts";
import players from "./players";
import festivals from "./festivals";
import media from "./media";
import state from "./state";
import channels from "./channels";
import mediaSources from "./mediaSources";

const router = Router();
router.use(requireAgentSecret);
router.use(posts);
router.use(players);
router.use(festivals);
router.use(media);
router.use(state);
router.use(channels);
router.use(mediaSources);

export default router;
```

Route-order note: `players.ts` declares `POST /players/merge` after `POST /players` — no conflict (different paths). `PATCH /players/:slug` does not catch `/players/merge` (different method).

- [ ] **Step 2: Mount and require the env var** — in `api/src/index.ts`:
  - Replace `import syncRouter from "./routes/sync";` with `import agentRouter from "./routes/agent";`
  - Change `const REQUIRED_ENV = ["DATABASE_URL", "NEXTAUTH_SECRET", "SYNC_SECRET"];` to `const REQUIRED_ENV = ["DATABASE_URL", "NEXTAUTH_SECRET", "SYNC_SECRET", "AGENT_SECRET"];`
  - Replace `app.use("/posts/sync", syncRouter);` with `app.use("/agent", agentRouter);`

Then delete the old router: `git rm api/src/routes/sync.ts`.

- [ ] **Step 3: Remove scrape/sync write endpoints**
  - `api/src/routes/players.ts`: delete the two handlers `router.post("/scrape", ...)` and `router.post("/scrape/results", ...)` (from the `// POST /players/scrape` comment through the end of the `/scrape/results` handler).
  - `api/src/routes/festivals.ts`: delete the `router.post("/sync", ...)` handler; delete `EVENT_SYNC_FIELDS` if it becomes unused.
  - `api/src/routes/events.ts`: delete the `router.post("/sync", ...)` handler.
  - Remove now-unused imports (`requireSyncSecret`, `EventStatus`, `pickFields`) only where TypeScript reports them unused.

- [ ] **Step 4: Public reads follow PostPlayer** — in `api/src/routes/posts.ts`:

In `postInclude` add after `mediaSource`:

```ts
    players: { select: { player: { select: { id: true, slug: true, nameEn: true, nameRu: true, photoUrl: true } } } },
```

In `toPostDto`, flatten the links (replace the function):

```ts
function toPostDto<T extends { _count: { likes: number; comments: number }; likes?: unknown; players?: { player: unknown }[] }>(p: T) {
  const { _count, likes, players, ...rest } = p;
  return {
    ...rest,
    players: (players ?? []).map((x) => x.player),
    likeCount: _count.likes,
    commentsCount: _count.comments,
    likedByMe: Array.isArray(likes) && likes.length > 0,
  };
}
```

In `GET /`, replace the favorites `OR` block's player clause and the `playerId` filter:

```ts
    favoritesFilter = {
      OR: [
        ...(playerIds.length > 0
          ? [{ playerId: { in: playerIds } }, { players: { some: { playerId: { in: playerIds } } } }]
          : []),
        ...(mediaSourceIds.length > 0 ? [{ mediaSourceId: { in: mediaSourceIds } }] : []),
      ],
    };
```

```ts
      ...(playerId
        ? { OR: [{ playerId: playerId as string }, { players: { some: { playerId: playerId as string } } }] }
        : {}),
```

Because both `favoritesFilter` and the `playerId` filter can now carry `OR`, combine them with `AND` in the `where`:

```ts
    where: {
      published: true,
      ...(safeCategory ? { category: safeCategory } : {}),
      AND: [
        playerId ? { OR: [{ playerId: playerId as string }, { players: { some: { playerId: playerId as string } } }] } : {},
        favoritesFilter,
      ],
    },
```

(and remove the separate `...(playerId ? ...)` and `...favoritesFilter` spreads).

In `api/src/routes/players.ts` `GET /:slug`, the profile must show linked posts too. Replace the `posts:` include and the posts count with a separate query after loading the player:

```ts
// inside GET /:slug, remove `posts: {...}` from include and `posts: {...}` from _count, then after the 404 check:
  const postWhere = { published: true, OR: [{ playerId: player.id }, { players: { some: { playerId: player.id } } }] };
  const [posts, postsCount] = await Promise.all([
    prisma.post.findMany({
      where: postWhere,
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, slug: true, category: true, title: true, titleEn: true, text: true, textEn: true, mediaUrls: true, createdAt: true, _count: { select: { likes: true } } },
    }),
    prisma.post.count({ where: postWhere }),
  ]);
  const { _count, ...rest } = player;
  res.json({
    ...rest,
    followersCount: _count.subscriptions,
    postsCount,
    posts: posts.map(({ _count: c, ...post }) => ({ ...post, likeCount: c.likes })),
  });
```

with `_count: { select: { subscriptions: true } }` left in the include.

- [ ] **Step 5: Type check and unit tests**

Run: `cd api && npx tsc --noEmit && npx vitest run`
Expected: no type errors; all test files pass.

- [ ] **Step 6: Smoke test against the local DB**

Add to `api/.env`: `AGENT_SECRET=<output of: openssl rand -base64 32>`. Start: `cd api && npm run dev`. In another shell:

```bash
S=$(grep ^AGENT_SECRET= api/.env | cut -d= -f2-)
curl -s -o /dev/null -w "%{http_code}\n" localhost:4000/agent/players                          # 401
curl -s -H "x-agent-secret: $S" -H 'content-type: application/json' \
  -d '{"nameEn":"Smoke Test Player","aliases":["Smoky"],"region":"CIS"}' localhost:4000/agent/players   # {"slug":"smoke-test-player","created":true}
curl -s -H "x-agent-secret: $S" -H 'content-type: application/json' \
  -d '{"notionPageId":"smoke-0000-000000000001","origin":"WEB","title":"Смоук тест","text":"текст","textEn":"text","category":"EVENTS","playerSlugs":["smoke-test-player"]}' \
  localhost:4000/agent/posts                                                                    # 201 {"slug":"smouk-test-000001",...}
curl -s -H "x-agent-secret: $S" -H 'content-type: application/json' -X PATCH -d '{"published":false}' localhost:4000/agent/posts/smouk-test-000001   # {"slug":...,"ok":true}
curl -s localhost:4000/posts/smouk-test-000001                                                   # {"error":"not_found"}
```

Expected: codes/bodies as in the comments. Then clean up: `curl -s -X POST -H "x-agent-secret: $S" -H 'content-type: application/json' -d '{"keep":"x","remove":"y"}' localhost:4000/agent/players/merge` returns 404 (sanity), and delete the smoke rows with `cd api && npx prisma studio` or leave them in the dev DB (seed data uses the `seed-` prefix; smoke rows are harmless).

- [ ] **Step 7: Commit**

```bash
git add -A api/src
git commit -m "feat(api): mount /agent behind AGENT_SECRET; drop posts/sync and scraper endpoints; feeds follow PostPlayer"
```

---

## Phase B — Parser: newsroom CLI

### Task 11: Vitest in parser, agent API client

**Files:**
- Modify: `parser/package.json`
- Create: `parser/vitest.config.ts`
- Create: `parser/src/newsroom/agentApi.ts`
- Test: `parser/src/newsroom/agentApi.test.ts`

- [ ] **Step 1: Install vitest and add scripts**

Run: `cd parser && npm i -D vitest@3.2.7`
Then in `parser/package.json` `scripts` add:

```json
    "test": "vitest run",
    "newsroom": "ts-node --transpile-only src/newsroom/cli.ts"
```

and change `"exclude"` in `parser/tsconfig.json` to `["node_modules", "dist", "src/**/*.test.ts"]`.

Create `parser/vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
```

- [ ] **Step 2: Write the failing test**

```ts
// parser/src/newsroom/agentApi.test.ts
import { describe, it, expect, vi } from "vitest";
import { createAgentApi, ApiError } from "./agentApi";

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

describe("createAgentApi", () => {
  it("sends the agent secret and JSON body", async () => {
    const fetchImpl = fakeFetch(201, { slug: "x" });
    const api = createAgentApi({ baseUrl: "http://api", secret: "s3cr3t", fetchImpl });
    await expect(api.post("/agent/posts", { a: 1 })).resolves.toEqual({ slug: "x" });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://api/agent/posts");
    expect(init.method).toBe("POST");
    expect((init.headers as Record<string, string>)["x-agent-secret"]).toBe("s3cr3t");
    expect(init.body).toBe('{"a":1}');
  });

  it("throws ApiError with status and server message", async () => {
    const api = createAgentApi({ baseUrl: "http://api", secret: "s", fetchImpl: fakeFetch(400, { error: "unknown: player:x" }) });
    await expect(api.get("/agent/players")).rejects.toEqual(new ApiError(400, "unknown: player:x"));
  });

  it("refuses to start without a secret", () => {
    expect(() => createAgentApi({ baseUrl: "http://api", secret: "" })).toThrow("AGENT_SECRET is not set");
  });
});
```

- [ ] **Step 3: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/agentApi.test.ts`
Expected: FAIL — cannot find module `./agentApi`.

- [ ] **Step 4: Implement**

```ts
// parser/src/newsroom/agentApi.ts
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface AgentApi {
  get<T = unknown>(path: string): Promise<T>;
  post<T = unknown>(path: string, body: unknown): Promise<T>;
  patch<T = unknown>(path: string, body: unknown): Promise<T>;
  put<T = unknown>(path: string, body: unknown): Promise<T>;
  del<T = unknown>(path: string): Promise<T>;
}

export function createAgentApi(opts: { baseUrl: string; secret: string; fetchImpl?: typeof fetch }): AgentApi {
  if (!opts.secret) throw new Error("AGENT_SECRET is not set");
  const f = opts.fetchImpl ?? fetch;

  async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await f(`${opts.baseUrl}${path}`, {
      method,
      headers: { "content-type": "application/json", "x-agent-secret": opts.secret },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new ApiError(res.status, (data && data.error) || text || res.statusText);
    return data as T;
  }

  return {
    get: (p) => call("GET", p),
    post: (p, b) => call("POST", p, b),
    patch: (p, b) => call("PATCH", p, b),
    put: (p, b) => call("PUT", p, b),
    del: (p) => call("DELETE", p),
  };
}

/** From env, for the CLI. The secret is never printed. */
export function agentApiFromEnv(): AgentApi {
  return createAgentApi({ baseUrl: process.env.API_URL ?? "http://localhost:4000", secret: process.env.AGENT_SECRET ?? "" });
}
```

- [ ] **Step 5: Run the test**

Run: `cd parser && npx vitest run src/newsroom/agentApi.test.ts`
Expected: 3 passed.

- [ ] **Step 6: Commit**

```bash
git add parser/package.json parser/package-lock.json parser/vitest.config.ts parser/tsconfig.json parser/src/newsroom/agentApi.ts parser/src/newsroom/agentApi.test.ts
git commit -m "feat(parser): vitest + agent API client for the newsroom CLI"
```

---

### Task 12: Cross-process Notion rate limiter

**Files:**
- Create: `parser/src/newsroom/notion/limiter.ts`
- Test: `parser/src/newsroom/notion/limiter.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/notion/limiter.test.ts
import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { createFileLimiter } from "./limiter";

describe("createFileLimiter", () => {
  it("spaces requests 1/rate apart across limiter instances sharing a dir", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    let clock = 1_000_000;
    const waits: number[] = [];
    const opts = { dir, ratePerSec: 3, now: () => clock, sleep: async (ms: number) => { waits.push(ms); } };
    const a = createFileLimiter(opts);
    const b = createFileLimiter(opts); // a second CLI process
    await a.acquire();
    await b.acquire();
    await a.acquire();
    expect(waits.map(Math.round)).toEqual([0, 333, 667]);
    clock += 5_000; // idle for a while → no wait
    await b.acquire();
    expect(Math.round(waits[3])).toBe(0);
  });

  it("removes a stale lock left by a crashed process", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lim-"));
    fs.mkdirSync(path.join(dir, "lock"));
    const old = new Date(Date.now() - 60_000);
    fs.utimesSync(path.join(dir, "lock"), old, old);
    const lim = createFileLimiter({ dir, ratePerSec: 3, sleep: async () => {} });
    await expect(lim.acquire()).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/notion/limiter.test.ts`
Expected: FAIL — cannot find module `./limiter`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/notion/limiter.ts
import fs from "fs";
import os from "os";
import path from "path";

export interface Limiter {
  acquire(): Promise<void>;
}

const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * Token spacing shared by every CLI process on this machine (parallel agents),
 * so together they stay under Notion's ~3 requests/second.
 * Lock = atomic mkdir; state = next allowed timestamp in a file.
 */
export function createFileLimiter(opts: {
  dir?: string;
  ratePerSec?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Limiter {
  const dir = opts.dir ?? path.join(os.tmpdir(), "pokerlife-notion-limiter");
  const interval = 1000 / (opts.ratePerSec ?? 3);
  const now = opts.now ?? Date.now;
  const sleep = opts.sleep ?? realSleep;
  const lockDir = path.join(dir, "lock");
  const stateFile = path.join(dir, "next");
  fs.mkdirSync(dir, { recursive: true });

  async function lock() {
    for (let i = 0; ; i++) {
      try {
        fs.mkdirSync(lockDir);
        return;
      } catch {
        try {
          if (Date.now() - fs.statSync(lockDir).mtimeMs > 5_000) fs.rmSync(lockDir, { recursive: true, force: true });
        } catch { /* lock vanished between calls */ }
        if (i > 500) throw new Error("Notion limiter lock timeout");
        await realSleep(10);
      }
    }
  }

  return {
    async acquire() {
      await lock();
      let wait: number;
      try {
        const t = now();
        const next = fs.existsSync(stateFile) ? Number(fs.readFileSync(stateFile, "utf8")) || 0 : 0;
        const slot = Math.max(t, next);
        wait = slot - t;
        fs.writeFileSync(stateFile, String(slot + interval));
      } finally {
        fs.rmSync(lockDir, { recursive: true, force: true });
      }
      await sleep(wait);
    },
  };
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/notion/limiter.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/notion/limiter.ts parser/src/newsroom/notion/limiter.test.ts
git commit -m "feat(parser): cross-process Notion rate limiter"
```

---

### Task 13: Notion HTTP client with retry

**Files:**
- Create: `parser/src/newsroom/notion/http.ts`
- Test: `parser/src/newsroom/notion/http.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/notion/http.test.ts
import { describe, it, expect, vi } from "vitest";
import { createNotionHttp, NotionError } from "./http";

const noLimit = { acquire: async () => {} };
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

describe("createNotionHttp", () => {
  it("sends auth and version headers", async () => {
    const fetchImpl = vi.fn(async () => json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "tok", fetchImpl, limiter: noLimit, sleep: async () => {} });
    await http.request("POST", "/databases/db/query", { page_size: 1 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.notion.com/v1/databases/db/query");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect((init.headers as Record<string, string>)["Notion-Version"]).toBe("2022-06-28");
  });

  it("retries 429 honoring Retry-After, then succeeds", async () => {
    const sleeps: number[] = [];
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(json(429, { message: "rate" }, { "retry-after": "2" }))
      .mockResolvedValueOnce(json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async (ms) => { sleeps.push(ms); } });
    await expect(http.request("GET", "/pages/x")).resolves.toEqual({ ok: 1 });
    expect(sleeps).toEqual([2000]);
  });

  it("retries 5xx with backoff and gives up after maxRetries", async () => {
    const fetchImpl = vi.fn(async () => json(502, { message: "bad gateway" }));
    const sleeps: number[] = [];
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async (ms) => { sleeps.push(ms); }, maxRetries: 3 });
    await expect(http.request("GET", "/pages/x")).rejects.toEqual(new NotionError(502, "bad gateway"));
    expect(sleeps).toEqual([1000, 2000, 4000]);
  });

  it("does not retry 400", async () => {
    const fetchImpl = vi.fn(async () => json(400, { message: "validation" }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("GET", "/x")).rejects.toEqual(new NotionError(400, "validation"));
    expect(fetchImpl).toHaveBeenCalledOnce();
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/notion/http.test.ts`
Expected: FAIL — cannot find module `./http`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/notion/http.ts
import { Limiter, createFileLimiter } from "./limiter";

export class NotionError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export interface NotionHttp {
  request<T = any>(method: string, path: string, body?: unknown): Promise<T>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export function createNotionHttp(opts: {
  token: string;
  fetchImpl?: typeof fetch;
  limiter?: Limiter;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
}): NotionHttp {
  const f = opts.fetchImpl ?? fetch;
  const limiter = opts.limiter ?? createFileLimiter({});
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const maxRetries = opts.maxRetries ?? 5;

  return {
    async request(method, path, body) {
      for (let attempt = 0; ; attempt++) {
        await limiter.acquire();
        const res = await f(`https://api.notion.com/v1${path}`, {
          method,
          headers: {
            Authorization: `Bearer ${opts.token}`,
            "Content-Type": "application/json",
            "Notion-Version": "2022-06-28",
          },
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        });
        const text = await res.text();
        const data = text ? JSON.parse(text) : null;
        if (res.ok) return data;

        const retryable = res.status === 429 || res.status >= 500;
        if (!retryable || attempt >= maxRetries) throw new NotionError(res.status, data?.message ?? text);
        const retryAfter = Number(res.headers.get("retry-after"));
        await sleep(res.status === 429 && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
      }
    },
  };
}

export function notionHttpFromEnv(): NotionHttp {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw new Error("NOTION_TOKEN is not set");
  return createNotionHttp({ token });
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/notion/http.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/notion/http.ts parser/src/newsroom/notion/http.test.ts
git commit -m "feat(parser): Notion HTTP client with 429/5xx retry"
```

---

### Task 14: Card model — statuses, transitions, Notion property mapping

**Files:**
- Create: `parser/src/newsroom/card.ts`
- Test: `parser/src/newsroom/card.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/card.test.ts
import { describe, it, expect } from "vitest";
import { cardFromPage, cardPropsPatch, nextStatus, P } from "./card";

const page = {
  id: "page-1",
  created_time: "2026-11-30T10:00:00.000Z",
  last_edited_time: "2026-11-30T11:00:00.000Z",
  properties: {
    Title: { type: "title", title: [{ plain_text: "Кленин " }, { plain_text: "берёт титул" }] },
    TitleEn: { type: "rich_text", rich_text: [{ plain_text: "Klenin wins" }] },
    Status: { type: "select", select: { name: "written" } },
    Flow: { type: "select", select: { name: "web" } },
    Category: { type: "select", select: { name: "EVENTS" } },
    Players: { type: "multi_select", multi_select: [{ name: "klenin" }] },
    Festival: { type: "rich_text", rich_text: [{ plain_text: "triton-cyprus-2026" }] },
    Priority: { type: "number", number: 4 },
    Source: { type: "url", url: "https://cardplayer.com/a" },
    Image: { type: "url", url: null },
    ReviewReason: { type: "rich_text", rich_text: [] },
    PostSlug: { type: "rich_text", rich_text: [] },
    LockedBy: { type: "rich_text", rich_text: [{ plain_text: "writer" }] },
    LockedAt: { type: "date", date: { start: "2026-11-30T10:30:00.000Z" } },
    Attempts: { type: "number", number: null },
    TgMessageId: { type: "rich_text", rich_text: [] },
    TgChannelId: { type: "rich_text", rich_text: [] },
    PlayerSlug: { type: "rich_text", rich_text: [] },
    MediaSourceSlug: { type: "rich_text", rich_text: [] },
    MediaUrls: { type: "rich_text", rich_text: [{ plain_text: '["https://s3/a.jpg"]' }] },
    TgDate: { type: "date", date: null },
  },
};

describe("cardFromPage", () => {
  it("maps Notion properties to a Card", () => {
    expect(cardFromPage(page)).toEqual({
      id: "page-1",
      title: "Кленин берёт титул",
      titleEn: "Klenin wins",
      status: "written",
      flow: "web",
      category: "EVENTS",
      players: ["klenin"],
      festival: "triton-cyprus-2026",
      priority: 4,
      source: "https://cardplayer.com/a",
      image: null,
      reviewReason: null,
      postSlug: null,
      lockedBy: "writer",
      lockedAt: "2026-11-30T10:30:00.000Z",
      attempts: 0,
      tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: ["https://s3/a.jpg"], date: null },
      createdAt: "2026-11-30T10:00:00.000Z",
      lastEditedAt: "2026-11-30T11:00:00.000Z",
    });
  });

  it("reads the legacy title property `Text` and legacy flow-less TG cards", () => {
    const legacy = { ...page, properties: { Text: { type: "title", title: [{ plain_text: "old" }] }, Status: { type: "select", select: { name: "draft" } }, TgMessageId: { type: "rich_text", rich_text: [{ plain_text: "5" }] } } };
    const c = cardFromPage(legacy);
    expect(c.title).toBe("old");
    expect(c.flow).toBe("tg");
    expect(c.status).toBe("draft");
  });
});

describe("cardPropsPatch", () => {
  it("builds Notion property values only for provided keys", () => {
    expect(cardPropsPatch({ status: "assigned", players: ["a", "b"], priority: 5, reviewReason: null })).toEqual({
      [P.status]: { select: { name: "assigned" } },
      [P.players]: { multi_select: [{ name: "a" }, { name: "b" }] },
      [P.priority]: { number: 5 },
      [P.reviewReason]: { rich_text: [] },
    });
  });
});

describe("nextStatus", () => {
  it("allows a forward move", () => {
    expect(nextStatus({ status: "found", attempts: 0 }, "assigned")).toEqual({ status: "assigned", attempts: 0 });
  });
  it("rejects an illegal jump", () => {
    expect(() => nextStatus({ status: "found", attempts: 0 }, "published")).toThrow("found → published is not allowed");
  });
  it("counts publisher returns", () => {
    expect(nextStatus({ status: "translated", attempts: 0 }, "assigned")).toEqual({ status: "assigned", attempts: 1 });
  });
  it("turns a third return into rejected", () => {
    expect(nextStatus({ status: "translated", attempts: 2 }, "written")).toEqual({
      status: "rejected",
      attempts: 2,
      reason: "слишком много доработок",
    });
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/card.test.ts`
Expected: FAIL — cannot find module `./card`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/card.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
export const STATUSES = [
  "draft", "found", "assigned", "written", "illustrated", "approved",
  "translated", "ready", "published", "review", "rejected",
] as const;
export type Status = (typeof STATUSES)[number];
export const FLOWS = ["web", "tg", "data"] as const;
export type Flow = (typeof FLOWS)[number];
export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

/** Notion property names — one place to rename. */
export const P = {
  title: "Title", titleEn: "TitleEn", status: "Status", flow: "Flow", category: "Category",
  players: "Players", festival: "Festival", priority: "Priority", source: "Source", image: "Image",
  reviewReason: "ReviewReason", postSlug: "PostSlug", lockedBy: "LockedBy", lockedAt: "LockedAt",
  attempts: "Attempts", tgMessageId: "TgMessageId", tgChannelId: "TgChannelId", playerSlug: "PlayerSlug",
  mediaSourceSlug: "MediaSourceSlug", mediaUrls: "MediaUrls", tgDate: "TgDate",
} as const;

export interface Card {
  id: string;
  title: string;
  titleEn: string | null;
  status: Status;
  flow: Flow;
  category: string | null;
  players: string[];
  festival: string | null;
  priority: number | null;
  source: string | null;
  image: string | null;
  reviewReason: string | null;
  postSlug: string | null;
  lockedBy: string | null;
  lockedAt: string | null;
  attempts: number;
  tg: { messageId: string | null; channelId: string | null; playerSlug: string | null; mediaSourceSlug: string | null; mediaUrls: string[]; date: string | null };
  createdAt: string;
  lastEditedAt: string;
}

export type CardProps = Partial<Pick<Card,
  "title" | "titleEn" | "status" | "flow" | "category" | "players" | "festival" | "priority" |
  "source" | "image" | "reviewReason" | "postSlug" | "lockedBy" | "lockedAt" | "attempts">>;

const plain = (arr: any[] | undefined) => (arr ?? []).map((t) => t.plain_text ?? t.text?.content ?? "").join("");
const textOrNull = (p: any) => {
  const s = plain(p?.rich_text).trim();
  return s ? s : null;
};

export function cardFromPage(page: any): Card {
  const props = page.properties ?? {};
  const titleProp = props[P.title] ?? Object.values(props).find((p: any) => p?.type === "title");
  let mediaUrls: string[] = [];
  try {
    const parsed = JSON.parse(plain(props[P.mediaUrls]?.rich_text) || "[]");
    if (Array.isArray(parsed)) mediaUrls = parsed;
  } catch { /* legacy garbage → no media */ }
  const tgMessageId = textOrNull(props[P.tgMessageId]);

  return {
    id: page.id,
    title: plain((titleProp as any)?.title).trim(),
    titleEn: textOrNull(props[P.titleEn]),
    status: (props[P.status]?.select?.name ?? "draft") as Status,
    flow: (props[P.flow]?.select?.name ?? (tgMessageId ? "tg" : "web")) as Flow,
    category: props[P.category]?.select?.name ?? null,
    players: (props[P.players]?.multi_select ?? []).map((o: any) => o.name),
    festival: textOrNull(props[P.festival]),
    priority: props[P.priority]?.number ?? null,
    source: props[P.source]?.url ?? null,
    image: props[P.image]?.url ?? null,
    reviewReason: textOrNull(props[P.reviewReason]),
    postSlug: textOrNull(props[P.postSlug]),
    lockedBy: textOrNull(props[P.lockedBy]),
    lockedAt: props[P.lockedAt]?.date?.start ?? null,
    attempts: props[P.attempts]?.number ?? 0,
    tg: {
      messageId: tgMessageId,
      channelId: textOrNull(props[P.tgChannelId]),
      playerSlug: textOrNull(props[P.playerSlug]),
      mediaSourceSlug: textOrNull(props[P.mediaSourceSlug]),
      mediaUrls,
      date: props[P.tgDate]?.date?.start ?? null,
    },
    createdAt: page.created_time,
    lastEditedAt: page.last_edited_time,
  };
}

const rt = (s: string | null | undefined) => ({ rich_text: s ? [{ type: "text", text: { content: s.slice(0, 2000) } }] : [] });

export function cardPropsPatch(patch: CardProps): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (patch.title !== undefined) out[P.title] = { title: [{ type: "text", text: { content: patch.title.slice(0, 2000) } }] };
  if (patch.titleEn !== undefined) out[P.titleEn] = rt(patch.titleEn);
  if (patch.status !== undefined) out[P.status] = { select: { name: patch.status } };
  if (patch.flow !== undefined) out[P.flow] = { select: { name: patch.flow } };
  if (patch.category !== undefined) out[P.category] = { select: patch.category ? { name: patch.category } : null };
  if (patch.players !== undefined) out[P.players] = { multi_select: patch.players.map((name) => ({ name })) };
  if (patch.festival !== undefined) out[P.festival] = rt(patch.festival);
  if (patch.priority !== undefined) out[P.priority] = { number: patch.priority };
  if (patch.source !== undefined) out[P.source] = { url: patch.source };
  if (patch.image !== undefined) out[P.image] = { url: patch.image };
  if (patch.reviewReason !== undefined) out[P.reviewReason] = rt(patch.reviewReason);
  if (patch.postSlug !== undefined) out[P.postSlug] = rt(patch.postSlug);
  if (patch.lockedBy !== undefined) out[P.lockedBy] = rt(patch.lockedBy);
  if (patch.lockedAt !== undefined) out[P.lockedAt] = { date: patch.lockedAt ? { start: patch.lockedAt } : null };
  if (patch.attempts !== undefined) out[P.attempts] = { number: patch.attempts };
  return out;
}

const TRANSITIONS: Record<Status, Status[]> = {
  draft: ["approved", "rejected", "review", "found"],
  found: ["assigned", "rejected"],
  assigned: ["written", "rejected"],
  written: ["illustrated", "rejected"],
  illustrated: ["translated", "rejected"],
  approved: ["translated", "rejected", "review"],
  translated: ["published", "review", "rejected", "assigned", "written", "illustrated", "approved"],
  ready: ["published", "review", "rejected", "assigned", "written", "illustrated", "approved"],
  published: ["ready", "rejected"],
  review: ["ready", "rejected"],
  rejected: ["ready"],
};
const RETURN_FROM: Status[] = ["translated", "ready"];
const RETURN_TO: Status[] = ["assigned", "written", "illustrated", "approved"];
export const MAX_RETURNS = 2;

/** Validates a status change and applies the "max 2 returns, then rejected" rule. */
export function nextStatus(
  current: { status: Status; attempts: number },
  to: Status,
): { status: Status; attempts: number; reason?: string } {
  if (current.status === to) return { status: to, attempts: current.attempts };
  if (!TRANSITIONS[current.status].includes(to)) throw new Error(`${current.status} → ${to} is not allowed`);
  if (RETURN_FROM.includes(current.status) && RETURN_TO.includes(to)) {
    if (current.attempts >= MAX_RETURNS) return { status: "rejected", attempts: current.attempts, reason: "слишком много доработок" };
    return { status: to, attempts: current.attempts + 1 };
  }
  return { status: to, attempts: current.attempts };
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/card.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/card.ts parser/src/newsroom/card.test.ts
git commit -m "feat(parser): newsroom card model — statuses, transitions, Notion props"
```

---

### Task 15: Page body sections ↔ Notion blocks

**Files:**
- Create: `parser/src/newsroom/body.ts`
- Test: `parser/src/newsroom/body.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/body.test.ts
import { describe, it, expect } from "vitest";
import { parseBody, renderSection, richText, SECTION_TITLES } from "./body";

const h = (id: string, text: string) => ({ id, type: "heading_2", heading_2: { rich_text: [{ plain_text: text }] } });
const p = (id: string, text: string) => ({ id, type: "paragraph", paragraph: { rich_text: [{ plain_text: text }] } });
const li = (id: string, url: string) => ({ id, type: "bulleted_list_item", bulleted_list_item: { rich_text: [{ plain_text: url, href: url }] } });
const img = (id: string, url: string, caption: string) => ({ id, type: "image", image: { type: "external", external: { url }, caption: [{ plain_text: caption }] } });

describe("parseBody", () => {
  it("reads sections by heading", () => {
    const parsed = parseBody([
      h("h1", "RU"), p("a", "Первый абзац."), p("b", "Второй."),
      h("h2", "EN"), p("c", "First."),
      h("h3", "Источники"), li("d", "https://x.com/1"),
      h("h4", "Медиа"), img("e", "https://s3/a.jpg", "Фото: Triton"),
      h("h5", "Журнал"), p("f", "2026-11-30T10:00:00Z · scout · found · новое"),
    ]);
    expect(parsed.sections).toEqual({
      ru: "Первый абзац.\n\nВторой.",
      en: "First.",
      sources: ["https://x.com/1"],
      media: [{ url: "https://s3/a.jpg", credit: "Фото: Triton" }],
      log: ["2026-11-30T10:00:00Z · scout · found · новое"],
    });
    expect(parsed.index.ru).toEqual({ headingId: "h1", blockIds: ["a", "b"] });
    expect(parsed.index.log).toEqual({ headingId: "h5", blockIds: ["f"] });
  });

  it("treats text before any heading as legacy RU text", () => {
    const parsed = parseBody([p("a", "старый пост"), { id: "t", type: "heading_3", heading_3: { rich_text: [{ plain_text: "🎙 Транскрипция" }] } }, p("b", "расшифровка")]);
    expect(parsed.sections.ru).toBe("старый пост\n\n🎙 Транскрипция\n\nрасшифровка");
    expect(parsed.index.ru).toEqual({ headingId: null, blockIds: ["a", "t", "b"] });
  });
});

describe("renderSection", () => {
  it("renders paragraphs split on blank lines", () => {
    expect(renderSection("ru", { ru: "a\n\nb" })).toEqual([
      { object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: "a" } }] } },
      { object: "block", type: "paragraph", paragraph: { rich_text: [{ type: "text", text: { content: "b" } }] } },
    ]);
  });
  it("renders sources as links and media as images with caption", () => {
    expect(renderSection("sources", { sources: ["https://x.com/1"] })[0]).toEqual({
      object: "block", type: "bulleted_list_item",
      bulleted_list_item: { rich_text: [{ type: "text", text: { content: "https://x.com/1", link: { url: "https://x.com/1" } } }] },
    });
    expect(renderSection("media", { media: [{ url: "https://s3/a.jpg", credit: "Фото: X" }] })[0]).toEqual({
      object: "block", type: "image",
      image: { type: "external", external: { url: "https://s3/a.jpg" }, caption: [{ type: "text", text: { content: "Фото: X" } }] },
    });
  });
  it("exposes the fixed heading titles", () => {
    expect(SECTION_TITLES).toEqual({ ru: "RU", en: "EN", sources: "Источники", media: "Медиа", log: "Журнал" });
  });
});

describe("richText", () => {
  it("splits long text into 2000-char chunks", () => {
    const parts = richText("x".repeat(4500));
    expect(parts.map((t) => t.text.content.length)).toEqual([2000, 2000, 500]);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/body.test.ts`
Expected: FAIL — cannot find module `./body`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/body.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
export type SectionKey = "ru" | "en" | "sources" | "media" | "log";
export const SECTION_ORDER: SectionKey[] = ["ru", "en", "sources", "media", "log"];
export const SECTION_TITLES: Record<SectionKey, string> = { ru: "RU", en: "EN", sources: "Источники", media: "Медиа", log: "Журнал" };

export interface MediaItem { url: string; credit?: string }
export interface Sections {
  ru: string | null;
  en: string | null;
  sources: string[];
  media: MediaItem[];
  log: string[];
}
export interface SectionIndex { headingId: string | null; blockIds: string[] }

const plain = (arr: any[] | undefined) => (arr ?? []).map((t) => t.plain_text ?? t.text?.content ?? "").join("");
const blockText = (b: any) => plain(b[b.type]?.rich_text);

export function richText(text: string, link?: string) {
  const out: { type: "text"; text: { content: string; link?: { url: string } } }[] = [];
  for (let i = 0; i < text.length || (i === 0 && text.length === 0); i += 2000) {
    out.push({ type: "text", text: { content: text.slice(i, i + 2000), ...(link ? { link: { url: link } } : {}) } });
    if (text.length === 0) break;
  }
  return out;
}

export function parseBody(blocks: any[]): { sections: Sections; index: Partial<Record<SectionKey, SectionIndex>> } {
  const titleToKey = new Map(Object.entries(SECTION_TITLES).map(([k, t]) => [t, k as SectionKey]));
  const sections: Sections = { ru: null, en: null, sources: [], media: [], log: [] };
  const index: Partial<Record<SectionKey, SectionIndex>> = {};
  const texts: Record<"ru" | "en", string[]> = { ru: [], en: [] };
  let current: SectionKey | null = null;

  for (const b of blocks) {
    if (b.type === "heading_2" && titleToKey.has(blockText(b).trim())) {
      current = titleToKey.get(blockText(b).trim())!;
      index[current] = { headingId: b.id, blockIds: [] };
      continue;
    }
    const key: SectionKey = current ?? "ru"; // legacy cards: body without headings is the RU text
    if (!index[key]) index[key] = { headingId: null, blockIds: [] };
    index[key]!.blockIds.push(b.id);

    if (key === "ru" || key === "en") {
      const t = blockText(b);
      if (t) texts[key].push(t);
    } else if (key === "sources") {
      const rich = b[b.type]?.rich_text ?? [];
      const url = rich.find((t: any) => t.href)?.href ?? plain(rich).trim();
      if (url) sections.sources.push(url);
    } else if (key === "media" && b.type === "image") {
      const url = b.image?.external?.url ?? b.image?.file?.url;
      const credit = plain(b.image?.caption).trim();
      if (url) sections.media.push(credit ? { url, credit } : { url });
    } else if (key === "log") {
      const t = blockText(b).trim();
      if (t) sections.log.push(t);
    }
  }
  sections.ru = texts.ru.length ? texts.ru.join("\n\n") : null;
  sections.en = texts.en.length ? texts.en.join("\n\n") : null;
  return { sections, index };
}

const para = (text: string) => ({ object: "block", type: "paragraph", paragraph: { rich_text: richText(text) } });

export function headingBlock(key: SectionKey) {
  return { object: "block", type: "heading_2", heading_2: { rich_text: richText(SECTION_TITLES[key]) } };
}

export function renderSection(key: SectionKey, s: Partial<Sections>): any[] {
  switch (key) {
    case "ru":
    case "en": {
      const text = s[key] ?? "";
      return text.split(/\n{2,}/).map((t) => t.trim()).filter(Boolean).map(para);
    }
    case "sources":
      return (s.sources ?? []).map((url) => ({
        object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: richText(url, url) },
      }));
    case "media":
      return (s.media ?? []).map((m) => ({
        object: "block", type: "image",
        image: { type: "external", external: { url: m.url }, caption: m.credit ? richText(m.credit) : [] },
      }));
    case "log":
      return (s.log ?? []).map(para);
  }
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/body.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/body.ts parser/src/newsroom/body.test.ts
git commit -m "feat(parser): card body sections ↔ Notion blocks"
```

---

### Task 16: Cards repository

**Files:**
- Create: `parser/src/newsroom/cards.ts`
- Test: `parser/src/newsroom/cards.test.ts`

- [ ] **Step 1: Write the failing test** (in-memory fake of the Notion endpoints used)

```ts
// parser/src/newsroom/cards.test.ts
import { describe, it, expect } from "vitest";
import { createCardsRepo } from "./cards";
import type { NotionHttp } from "./notion/http";

/** Minimal in-memory Notion: pages with properties, blocks as ordered children. */
function fakeNotion() {
  const pages = new Map<string, any>();
  const children = new Map<string, any[]>();
  let n = 0;
  const calls: string[] = [];
  const http: NotionHttp = {
    async request(method, path, body: any) {
      calls.push(`${method} ${path}`);
      if (method === "POST" && path === "/pages") {
        const id = `p${++n}`;
        const props: any = {};
        for (const [k, v] of Object.entries<any>(body.properties)) props[k] = toRead(v);
        pages.set(id, { id, created_time: "2026-11-30T10:00:00.000Z", last_edited_time: "2026-11-30T10:00:00.000Z", properties: props });
        children.set(id, (body.children ?? []).map((b: any) => ({ ...b, id: `b${++n}` })));
        return pages.get(id);
      }
      let m = path.match(/^\/pages\/(.+)$/);
      if (m && method === "GET") return pages.get(m[1]);
      if (m && method === "PATCH") {
        const pg = pages.get(m[1]);
        for (const [k, v] of Object.entries<any>(body.properties ?? {})) pg.properties[k] = toRead(v);
        if (body.archived) pg.archived = true;
        return pg;
      }
      m = path.match(/^\/blocks\/(.+)\/children/);
      if (m && method === "GET") return { results: children.get(m[1]) ?? [], has_more: false, next_cursor: null };
      if (m && method === "PATCH") {
        const list = children.get(m[1]) ?? [];
        const added = body.children.map((b: any) => ({ ...b, id: `b${++n}` }));
        const at = body.after ? list.findIndex((b) => b.id === body.after) + 1 : list.length;
        list.splice(at, 0, ...added);
        children.set(m[1], list);
        return { results: added };
      }
      m = path.match(/^\/blocks\/(.+)$/);
      if (m && method === "DELETE") {
        for (const [pid, list] of children) children.set(pid, list.filter((b) => b.id !== m![1]));
        return {};
      }
      m = path.match(/^\/databases\/(.+)\/query$/);
      if (m) {
        const status = body.filter?.and?.find((f: any) => f.property === "Status")?.select?.equals;
        const results = [...pages.values()].filter((pg) => !pg.archived && (!status || pg.properties.Status?.select?.name === status));
        return { results, has_more: false, next_cursor: null };
      }
      throw new Error(`unexpected ${method} ${path}`);
    },
  };
  return { http, pages, children, calls };
}

/** Notion write format → read format for the fields the repo uses. */
function toRead(v: any) {
  if (v.title) return { type: "title", title: v.title.map((t: any) => ({ plain_text: t.text.content })) };
  if (v.rich_text) return { type: "rich_text", rich_text: v.rich_text.map((t: any) => ({ plain_text: t.text.content })) };
  if ("select" in v) return { type: "select", select: v.select };
  if (v.multi_select) return { type: "multi_select", multi_select: v.multi_select };
  if ("number" in v) return { type: "number", number: v.number };
  if ("url" in v) return { type: "url", url: v.url };
  if ("date" in v) return { type: "date", date: v.date };
  return v;
}

const now = () => new Date("2026-11-30T12:00:00.000Z");

describe("cards repo", () => {
  it("creates a card with body sections and a journal line", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const card = await repo.create({ title: "Новость", flow: "web", status: "found", source: "https://x.com/a", ru: "Кратко.", sources: ["https://x.com/a"] }, "scout", "новая находка");
    const full = await repo.get(card.id);
    expect(full.card.status).toBe("found");
    expect(full.sections.ru).toBe("Кратко.");
    expect(full.sections.sources).toEqual(["https://x.com/a"]);
    expect(full.sections.log).toEqual(["2026-11-30T12:00:00.000Z · scout · found · новая находка"]);
  });

  it("updates status, rewrites only the changed section, appends to the journal, clears the lock", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "T", flow: "web", status: "assigned", ru: "старое" }, "editor", "назначено");
    await repo.claim(id, "writer");
    await repo.update(id, { status: "written", ru: "новый текст\n\nвторой абзац" }, "writer", "написано");
    const full = await repo.get(id);
    expect(full.card.status).toBe("written");
    expect(full.card.lockedBy).toBeNull();
    expect(full.sections.ru).toBe("новый текст\n\nвторой абзац");
    expect(full.sections.log).toHaveLength(2);
  });

  it("refuses illegal transitions", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "T", flow: "web", status: "found" }, "scout", "x");
    await expect(repo.update(id, { status: "published" }, "x", "y")).rejects.toThrow("found → published is not allowed");
  });

  it("list hides cards locked within the last hour", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const a = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
    await repo.create({ title: "B", flow: "web", status: "found" }, "scout", "x");
    await repo.claim(a.id, "editor");
    expect((await repo.list({ status: "found" })).map((c) => c.title)).toEqual(["B"]);
  });

  it("claim fails when another agent holds a fresh lock", async () => {
    const { http } = fakeNotion();
    const repo = createCardsRepo({ http, dbId: "db", now });
    const { id } = await repo.create({ title: "A", flow: "web", status: "found" }, "scout", "x");
    await repo.claim(id, "editor");
    await expect(repo.claim(id, "writer")).rejects.toThrow("locked by editor");
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/cards.test.ts`
Expected: FAIL — cannot find module `./cards`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/cards.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NotionHttp } from "./notion/http";
import { Card, CardProps, Flow, Status, cardFromPage, cardPropsPatch, nextStatus, P } from "./card";
import { Sections, SectionKey, SECTION_ORDER, parseBody, renderSection, headingBlock, MediaItem } from "./body";

export const LOCK_TTL_MS = 60 * 60 * 1000;

export interface CardFull { card: Card; sections: Sections }
export type CardInput = CardProps & { title: string; flow: Flow; status: Status } & Partial<Omit<Sections, "log">>;
export type CardPatch = CardProps & Partial<Omit<Sections, "log">>;

export interface CardsRepo {
  list(q: { status?: Status; flow?: Flow; limit?: number; includeLocked?: boolean }): Promise<Card[]>;
  listAll(): Promise<Card[]>;
  get(id: string): Promise<CardFull>;
  create(input: CardInput, agent: string, note: string): Promise<Card>;
  update(id: string, patch: CardPatch, agent: string, note: string): Promise<Card>;
  claim(id: string, agent: string): Promise<Card>;
  archive(id: string): Promise<void>;
}

const SECTION_KEYS: (keyof Omit<Sections, "log">)[] = ["ru", "en", "sources", "media"];

export function createCardsRepo(opts: { http: NotionHttp; dbId: string; now?: () => Date }): CardsRepo {
  const { http, dbId } = opts;
  const now = opts.now ?? (() => new Date());

  const isLocked = (c: Card) => !!c.lockedBy && !!c.lockedAt && now().getTime() - Date.parse(c.lockedAt) < LOCK_TTL_MS;
  const logLine = (agent: string, status: Status, note: string) =>
    `${now().toISOString()} · ${agent} · ${status} · ${note.replace(/\s+/g, " ").trim()}`;

  async function query(filter: any | undefined, limit: number): Promise<Card[]> {
    const out: Card[] = [];
    let cursor: string | undefined;
    do {
      const res = await http.request("POST", `/databases/${dbId}/query`, {
        page_size: Math.min(100, limit - out.length),
        sorts: [{ timestamp: "created_time", direction: "ascending" }],
        ...(filter ? { filter } : {}),
        ...(cursor ? { start_cursor: cursor } : {}),
      });
      out.push(...res.results.map(cardFromPage));
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor && out.length < limit);
    return out;
  }

  async function listChildren(id: string): Promise<any[]> {
    const out: any[] = [];
    let cursor: string | undefined;
    do {
      const res = await http.request("GET", `/blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
      out.push(...res.results);
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);
    return out;
  }

  async function append(id: string, blocks: any[], after?: string | null): Promise<any[]> {
    const added: any[] = [];
    let anchor = after ?? undefined;
    for (let i = 0; i < blocks.length; i += 100) {
      const res = await http.request("PATCH", `/blocks/${id}/children`, { children: blocks.slice(i, i + 100), ...(anchor ? { after: anchor } : {}) });
      added.push(...res.results);
      if (anchor && res.results.length) anchor = res.results[res.results.length - 1].id;
    }
    return added;
  }

  /** Rewrites changed sections in place and appends one journal line. */
  async function writeBody(id: string, patch: Partial<Sections>, log: string) {
    const blocks = await listChildren(id);
    const { index } = parseBody(blocks);
    for (const key of SECTION_ORDER) {
      const changed = key === "log" ? true : (patch as any)[key] !== undefined;
      if (!changed) continue;
      const content = key === "log" ? renderSection("log", { log: [log] }) : renderSection(key, patch);
      const idx = index[key];
      if (idx?.headingId) {
        if (key !== "log") for (const bid of idx.blockIds) await http.request("DELETE", `/blocks/${bid}`);
        const after = key === "log" ? idx.blockIds[idx.blockIds.length - 1] ?? idx.headingId : idx.headingId;
        await append(id, content, after);
      } else {
        // Legacy card or missing section: delete the heading-less RU text when replacing it, add heading + content at the end
        if (key === "ru" && idx && !idx.headingId) for (const bid of idx.blockIds) await http.request("DELETE", `/blocks/${bid}`);
        await append(id, [headingBlock(key), ...content]);
      }
    }
  }

  async function getCard(id: string): Promise<Card> {
    return cardFromPage(await http.request("GET", `/pages/${id}`));
  }

  return {
    async list({ status, flow, limit = 50, includeLocked = false }) {
      const and: any[] = [];
      if (status) and.push({ property: P.status, select: { equals: status } });
      if (flow) and.push({ property: P.flow, select: { equals: flow } });
      const cards = await query(and.length ? { and } : undefined, includeLocked ? limit : limit * 2);
      return cards.filter((c) => includeLocked || !isLocked(c)).slice(0, limit);
    },

    async listAll() {
      return query(undefined, 10_000);
    },

    async get(id) {
      const [card, blocks] = await Promise.all([getCard(id), listChildren(id)]);
      return { card, sections: parseBody(blocks).sections };
    },

    async create(input, agent, note) {
      const { ru, en, sources, media, ...props } = input;
      const body: Partial<Sections> = { ru: ru ?? null, en: en ?? null, sources: sources ?? [], media: (media ?? []) as MediaItem[], log: [logLine(agent, input.status, note)] };
      const children = SECTION_ORDER.flatMap((k) => [headingBlock(k), ...renderSection(k as SectionKey, body)]);
      const page = await http.request("POST", "/pages", {
        parent: { database_id: dbId },
        properties: cardPropsPatch({ attempts: 0, ...props }),
        children: children.slice(0, 100),
      });
      if (children.length > 100) await append(page.id, children.slice(100));
      return cardFromPage(page);
    },

    async update(id, patch, agent, note) {
      const current = await getCard(id);
      const props: CardProps = {};
      for (const [k, v] of Object.entries(patch)) if (!SECTION_KEYS.includes(k as any)) (props as any)[k] = v;
      let status = current.status;
      let reason = note;
      if (patch.status) {
        const next = nextStatus(current, patch.status);
        status = next.status;
        props.status = next.status;
        props.attempts = next.attempts;
        if (next.reason) {
          props.reviewReason = next.reason;
          reason = `${note} → ${next.reason}`;
        }
      }
      props.lockedBy = null;
      props.lockedAt = null;
      const page = await http.request("PATCH", `/pages/${id}`, { properties: cardPropsPatch(props) });
      const sections: Partial<Sections> = {};
      for (const k of SECTION_KEYS) if ((patch as any)[k] !== undefined) (sections as any)[k] = (patch as any)[k];
      await writeBody(id, sections, logLine(agent, status, reason));
      return cardFromPage(page);
    },

    async claim(id, agent) {
      const current = await getCard(id);
      if (isLocked(current) && current.lockedBy !== agent) throw new Error(`locked by ${current.lockedBy}`);
      const page = await http.request("PATCH", `/pages/${id}`, {
        properties: cardPropsPatch({ lockedBy: agent, lockedAt: now().toISOString() }),
      });
      return cardFromPage(page);
    },

    async archive(id) {
      await http.request("PATCH", `/pages/${id}`, { archived: true });
    },
  };
}

export function cardsRepoFromEnv(http: NotionHttp): CardsRepo {
  const dbId = process.env.NOTION_DATABASE_ID;
  if (!dbId) throw new Error("NOTION_DATABASE_ID is not set");
  return createCardsRepo({ http, dbId });
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/cards.test.ts`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/cards.ts parser/src/newsroom/cards.test.ts
git commit -m "feat(parser): newsroom cards repository (list/get/create/update/claim/archive)"
```

---

### Task 17: Publish a card

**Files:**
- Create: `parser/src/newsroom/publish.ts`
- Test: `parser/src/newsroom/publish.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/publish.test.ts
import { describe, it, expect, vi } from "vitest";
import { buildPostPayload, publishCard } from "./publish";
import type { CardFull } from "./cards";
import type { Card } from "./card";

const baseCard: Card = {
  id: "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", title: "Кленин берёт титул", titleEn: "Klenin wins", status: "translated",
  flow: "web", category: "EVENTS", players: ["klenin"], festival: "triton-cyprus-2026", priority: 4,
  source: "https://cardplayer.com/a", image: "https://s3/a.jpg", reviewReason: null, postSlug: null,
  lockedBy: null, lockedAt: null, attempts: 0,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-30T10:00:00.000Z", lastEditedAt: "2026-11-30T10:00:00.000Z",
};
const web: CardFull = {
  card: baseCard,
  sections: { ru: "Текст", en: "Text", sources: ["https://cardplayer.com/a", "https://triton.com/b"], media: [{ url: "https://s3/a.jpg", credit: "Фото: Triton" }], log: [] },
};

describe("buildPostPayload", () => {
  it("maps a WEB card", () => {
    expect(buildPostPayload(web)).toEqual({
      notionPageId: baseCard.id, origin: "WEB", title: "Кленин берёт титул", titleEn: "Klenin wins",
      text: "Текст", textEn: "Text", category: "EVENTS", mediaUrls: ["https://s3/a.jpg"],
      sourceUrls: ["https://cardplayer.com/a", "https://triton.com/b"], imageCredit: "Фото: Triton",
      playerSlugs: ["klenin"], festivalSlug: "triton-cyprus-2026",
    });
  });

  it("maps a TG card with its own media and ids", () => {
    const tg: CardFull = {
      card: { ...baseCard, flow: "tg", title: "пост", titleEn: null, image: null, festival: null, players: ["inner"],
        tg: { messageId: "45", channelId: "123", playerSlug: "inner", mediaSourceSlug: null, mediaUrls: ["https://s3/m.jpg"], date: "2026-11-29T08:00:00.000Z" } },
      sections: { ru: "привет", en: "hi", sources: [], media: [], log: [] },
    };
    expect(buildPostPayload(tg)).toEqual({
      notionPageId: baseCard.id, origin: "TG", text: "привет", textEn: "hi", category: "EVENTS",
      mediaUrls: ["https://s3/m.jpg"], sourceUrls: [], playerSlugs: ["inner"], mainPlayerSlug: "inner",
      tgChannelId: "123", tgMessageId: "45", date: "2026-11-29T08:00:00.000Z",
    });
  });

  it.each([
    [{ ...web, sections: { ...web.sections, en: null } }, "EN text is missing"],
    [{ ...web, sections: { ...web.sections, ru: null } }, "RU text is missing"],
    [{ ...web, sections: { ...web.sections, media: [] }, card: { ...baseCard, image: null } }, "WEB/DATA post needs an image"],
    [{ ...web, card: { ...baseCard, titleEn: null } }, "WEB/DATA post needs TitleEn"],
  ])("refuses an incomplete card (%#)", (full, msg) => {
    expect(() => buildPostPayload(full as CardFull)).toThrow(msg);
  });
});

describe("publishCard", () => {
  it("posts to the API, then marks the card published with the slug", async () => {
    const repo = { get: vi.fn(async () => web), update: vi.fn(async () => ({})) };
    const api = { post: vi.fn(async () => ({ slug: "klenin-beryot-titul-6789ab", created: true })) };
    const res = await publishCard(repo as never, api as never, baseCard.id, "publisher");
    expect(api.post).toHaveBeenCalledWith("/agent/posts", expect.objectContaining({ origin: "WEB" }));
    expect(repo.update).toHaveBeenCalledWith(baseCard.id, { status: "published", postSlug: "klenin-beryot-titul-6789ab", reviewReason: null }, "publisher", "опубликовано (новый пост)");
    expect(res).toEqual({ slug: "klenin-beryot-titul-6789ab", created: true });
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/publish.test.ts`
Expected: FAIL — cannot find module `./publish`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/publish.ts
import type { CardFull, CardsRepo } from "./cards";
import type { AgentApi } from "./agentApi";

export function buildPostPayload({ card, sections }: CardFull): Record<string, unknown> {
  if (!sections.ru) throw new Error("RU text is missing");
  if (!sections.en) throw new Error("EN text is missing");
  const origin = card.flow === "tg" ? "TG" : card.flow === "data" ? "DATA" : "WEB";
  const base: Record<string, unknown> = {
    notionPageId: card.id,
    origin,
    text: sections.ru,
    textEn: sections.en,
    category: card.category ?? "LIFE",
    sourceUrls: sections.sources,
    playerSlugs: card.players,
  };

  if (origin === "TG") {
    return {
      ...base,
      mediaUrls: card.tg.mediaUrls,
      ...(card.tg.playerSlug ? { mainPlayerSlug: card.tg.playerSlug } : {}),
      ...(card.tg.mediaSourceSlug ? { mediaSourceSlug: card.tg.mediaSourceSlug } : {}),
      ...(card.tg.channelId && card.tg.messageId ? { tgChannelId: card.tg.channelId, tgMessageId: card.tg.messageId } : {}),
      ...(card.tg.date ? { date: card.tg.date } : {}),
      ...(card.festival ? { festivalSlug: card.festival } : {}),
    };
  }

  if (!card.titleEn) throw new Error("WEB/DATA post needs TitleEn");
  const images = sections.media.length ? sections.media : card.image ? [{ url: card.image }] : [];
  if (!images.length) throw new Error("WEB/DATA post needs an image");
  return {
    ...base,
    title: card.title,
    titleEn: card.titleEn,
    mediaUrls: images.map((m) => m.url),
    ...(images[0] && "credit" in images[0] && images[0].credit ? { imageCredit: images[0].credit } : {}),
    ...(card.festival ? { festivalSlug: card.festival } : {}),
  };
}

export async function publishCard(repo: Pick<CardsRepo, "get" | "update">, api: Pick<AgentApi, "post">, id: string, agent: string) {
  const full = await repo.get(id);
  const res = await api.post<{ slug: string; created: boolean }>("/agent/posts", buildPostPayload(full));
  await repo.update(id, { status: "published", postSlug: res.slug, reviewReason: null }, agent, res.created ? "опубликовано (новый пост)" : "опубликовано (обновление)");
  return res;
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/publish.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/publish.ts parser/src/newsroom/publish.test.ts
git commit -m "feat(parser): publish a Notion card through /agent/posts"
```

---

### Task 18: `notion setup` and `notion cleanup`

**Files:**
- Create: `parser/src/newsroom/admin.ts`
- Test: `parser/src/newsroom/admin.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/admin.test.ts
import { describe, it, expect } from "vitest";
/* eslint-disable @typescript-eslint/no-explicit-any */
import { planSchemaPatch, selectForCleanup, DESK_PROPERTIES } from "./admin";
import type { Card } from "./card";

describe("planSchemaPatch", () => {
  it("renames the title, adds missing properties, merges select options, drops Published", () => {
    const db = {
      properties: {
        Text: { id: "title", type: "title", title: {} },
        Status: { type: "select", select: { options: [{ name: "draft", color: "gray" }, { name: "ready", color: "green" }] } },
        Category: { type: "select", select: { options: [{ name: "LIFE" }] } },
        Published: { type: "checkbox", checkbox: {} },
        TgMessageId: { type: "rich_text", rich_text: {} },
      },
    };
    const patch = planSchemaPatch(db);
    expect(patch.Text).toEqual({ name: "Title" });
    expect(patch.Published).toBeNull();
    expect(patch.Status.select.options.map((o: { name: string }) => o.name)).toEqual([
      "draft", "ready", "found", "assigned", "written", "illustrated", "approved", "translated", "published", "review", "rejected",
    ]);
    expect(patch.Players).toEqual({ multi_select: { options: [] } });
    expect(patch.LockedAt).toEqual({ date: {} });
    expect(patch.TgMessageId).toBeUndefined();
  });

  it("is a no-op on an already migrated database", () => {
    const properties: Record<string, any> = { Title: { type: "title", title: {} } };
    for (const [name, config] of Object.entries(DESK_PROPERTIES)) {
      const type = Object.keys(config)[0];
      properties[name] = { type, ...config };
    }
    expect(planSchemaPatch({ properties })).toEqual({});
  });
});

const card = (over: Partial<Card>): Card => ({
  id: "x", title: "t", titleEn: null, status: "published", flow: "web", category: null, players: [], festival: null,
  priority: null, source: null, image: null, reviewReason: null, postSlug: null, lockedBy: null, lockedAt: null, attempts: 0,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-01T00:00:00.000Z", lastEditedAt: "2026-11-01T00:00:00.000Z", ...over,
});

describe("selectForCleanup", () => {
  const now = new Date("2026-11-30T00:00:00.000Z");
  const opts = { retentionDays: 7, reviewTimeoutHours: 168 };

  it("times out old review cards and deletes everything else older than retention", () => {
    const r = selectForCleanup([
      card({ id: "old-pub", lastEditedAt: "2026-11-20T00:00:00.000Z" }),
      card({ id: "fresh-pub", lastEditedAt: "2026-11-28T00:00:00.000Z" }),
      card({ id: "old-review", status: "review", lastEditedAt: "2026-11-20T00:00:00.000Z" }),
      card({ id: "new-review", status: "review", lastEditedAt: "2026-11-27T00:00:00.000Z" }),
      card({ id: "stuck-found", status: "found", lastEditedAt: "2026-11-01T00:00:00.000Z" }),
    ], now, opts);
    expect(r.timeoutReview).toEqual(["old-review"]);
    expect(r.archive).toEqual(["old-pub", "stuck-found"]);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/admin.test.ts`
Expected: FAIL — cannot find module `./admin`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/admin.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NotionHttp } from "./notion/http";
import type { CardsRepo } from "./cards";
import { Card, CATEGORIES, FLOWS, P, STATUSES } from "./card";

/** Desired non-title properties and their Notion type config. */
export const DESK_PROPERTIES: Record<string, any> = {
  [P.titleEn]: { rich_text: {} },
  [P.status]: { select: { options: STATUSES.map((name) => ({ name })) } },
  [P.flow]: { select: { options: FLOWS.map((name) => ({ name })) } },
  [P.category]: { select: { options: CATEGORIES.map((name) => ({ name })) } },
  [P.players]: { multi_select: { options: [] } },
  [P.festival]: { rich_text: {} },
  [P.priority]: { number: {} },
  [P.source]: { url: {} },
  [P.image]: { url: {} },
  [P.reviewReason]: { rich_text: {} },
  [P.postSlug]: { rich_text: {} },
  [P.lockedBy]: { rich_text: {} },
  [P.lockedAt]: { date: {} },
  [P.attempts]: { number: {} },
  [P.tgMessageId]: { rich_text: {} },
  [P.tgChannelId]: { rich_text: {} },
  [P.playerSlug]: { rich_text: {} },
  [P.mediaSourceSlug]: { rich_text: {} },
  [P.mediaUrls]: { rich_text: {} },
  [P.tgDate]: { date: {} },
};

/** PATCH /databases body (properties part) that brings `db` to the desk schema. Empty = nothing to do. */
export function planSchemaPatch(db: { properties: Record<string, any> }): Record<string, any> {
  const patch: Record<string, any> = {};
  const props = db.properties;
  const [titleName] = Object.entries(props).find(([, v]) => v.type === "title") ?? [];
  if (titleName && titleName !== P.title) patch[titleName] = { name: P.title };
  if (props.Published) patch.Published = null;

  for (const [name, config] of Object.entries(DESK_PROPERTIES)) {
    const existing = props[name];
    const type = Object.keys(config)[0];
    if (!existing) {
      patch[name] = config;
      continue;
    }
    if (type === "select") {
      const have: { name: string }[] = existing.select?.options ?? [];
      const missing = config.select.options.filter((o: any) => !have.some((h) => h.name === o.name));
      if (missing.length) patch[name] = { select: { options: [...have.map((o: any) => ({ name: o.name, ...(o.color ? { color: o.color } : {}) })), ...missing] } };
    }
  }
  return patch;
}

export async function setupNotion(http: NotionHttp, dbId: string): Promise<{ changed: string[]; migratedPublished: number }> {
  const db = await http.request("GET", `/databases/${dbId}`);
  let migratedPublished = 0;
  // Before dropping the checkbox: cards already synced become status=published
  if (db.properties.Published) {
    let cursor: string | undefined;
    do {
      const res = await http.request("POST", `/databases/${dbId}/query`, {
        filter: { property: "Published", checkbox: { equals: true } },
        page_size: 100,
        ...(cursor ? { start_cursor: cursor } : {}),
      });
      for (const page of res.results) {
        await http.request("PATCH", `/pages/${page.id}`, { properties: { [P.status]: { select: { name: "published" } } } });
        migratedPublished++;
      }
      cursor = res.has_more ? res.next_cursor : undefined;
    } while (cursor);
  }
  const patch = planSchemaPatch(db);
  if (Object.keys(patch).length) await http.request("PATCH", `/databases/${dbId}`, { properties: patch });
  return { changed: Object.keys(patch), migratedPublished };
}

export function selectForCleanup(cards: Card[], now: Date, opts: { retentionDays: number; reviewTimeoutHours: number }) {
  const retentionCut = now.getTime() - opts.retentionDays * 86400_000;
  const reviewCut = now.getTime() - opts.reviewTimeoutHours * 3600_000;
  const timeoutReview: string[] = [];
  const archive: string[] = [];
  for (const c of cards) {
    const edited = Date.parse(c.lastEditedAt);
    if (c.status === "review") {
      if (edited < reviewCut) timeoutReview.push(c.id);
    } else if (edited < retentionCut) {
      archive.push(c.id);
    }
  }
  return { timeoutReview, archive };
}

export async function cleanupNotion(
  repo: CardsRepo,
  opts: { now?: Date; retentionDays: number; reviewTimeoutHours: number; dryRun: boolean; maxArchive: number; yes: boolean },
) {
  const now = opts.now ?? new Date();
  const cards = await repo.listAll();
  const plan = selectForCleanup(cards, now, opts);
  if (plan.archive.length > opts.maxArchive && !opts.yes && !opts.dryRun) {
    throw new Error(`cleanup would delete ${plan.archive.length} cards (> ${opts.maxArchive}); re-run with --yes after checking with --dry-run`);
  }
  if (!opts.dryRun) {
    for (const id of plan.timeoutReview) await repo.update(id, { status: "rejected", reviewReason: "нет решения" }, "cleanup", "review истёк");
    for (const id of plan.archive) await repo.archive(id);
  }
  return { dryRun: opts.dryRun, timedOutReview: plan.timeoutReview.length, archived: plan.archive.length };
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/admin.test.ts`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/admin.ts parser/src/newsroom/admin.test.ts
git commit -m "feat(parser): notion setup (schema migration) and 7-day cleanup with safety cap"
```

---

### Task 19: «Сводка» digest page

**Files:**
- Create: `parser/src/newsroom/digest.ts`
- Test: `parser/src/newsroom/digest.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/digest.test.ts
import { describe, it, expect } from "vitest";
import { buildDigest } from "./digest";
import type { Card } from "./card";

const card = (over: Partial<Card>): Card => ({
  id: "1f2e3d4c-aaaa-bbbb-cccc-0123456789ab", title: "t", titleEn: null, status: "review", flow: "web", category: null,
  players: [], festival: null, priority: null, source: null, image: null, reviewReason: null, postSlug: null,
  lockedBy: null, lockedAt: null, attempts: 0,
  tg: { messageId: null, channelId: null, playerSlug: null, mediaSourceSlug: null, mediaUrls: [], date: null },
  createdAt: "2026-11-30T00:00:00.000Z", lastEditedAt: "2026-11-30T00:00:00.000Z", ...over,
});

describe("buildDigest", () => {
  it("summarises published, review and rejection reasons", () => {
    const lines = buildDigest({
      now: new Date("2026-11-30T12:00:00.000Z"),
      siteUrl: "https://pokerlife.ru",
      recent: [
        { slug: "a", title: "Пост А", excerpt: "", createdAt: "2026-11-30T09:00:00.000Z" },
        { slug: "b", title: null, excerpt: "Текст поста Б длинный", createdAt: "2026-11-25T09:00:00.000Z" },
      ],
      cards: [
        card({ title: "Обвинение в читинге", status: "review", reviewReason: "обвинение реального человека" }),
        card({ status: "rejected", reviewReason: "дубль" }),
        card({ status: "rejected", reviewReason: "дубль" }),
        card({ status: "rejected", reviewReason: "реклама" }),
      ],
      extra: ["Не открылись: wsop.com"],
    });
    expect(lines).toEqual([
      { type: "heading", text: "Обновлено 30.11.2026 12:00 UTC" },
      { type: "heading", text: "Опубликовано за сутки: 1 · за неделю: 2" },
      { type: "link", text: "Пост А", url: "https://pokerlife.ru/ru/posts/a" },
      { type: "heading", text: "Ждёт решения: 1" },
      { type: "link", text: "Обвинение в читинге — обвинение реального человека", url: "https://www.notion.so/1f2e3d4caaaabbbbcccc0123456789ab" },
      { type: "heading", text: "Причины отклонения" },
      { type: "text", text: "дубль — 2" },
      { type: "text", text: "реклама — 1" },
      { type: "heading", text: "Из запуска" },
      { type: "text", text: "Не открылись: wsop.com" },
    ]);
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/digest.test.ts`
Expected: FAIL — cannot find module `./digest`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/digest.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import type { NotionHttp } from "./notion/http";
import type { Card } from "./card";
import { richText } from "./body";

export type DigestLine = { type: "heading" | "text"; text: string } | { type: "link"; text: string; url: string };
export interface RecentPost { slug: string; title: string | null; excerpt: string; createdAt: string }

const fmt = (d: Date) =>
  `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${d.getUTCFullYear()} ` +
  `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;

export function buildDigest(input: { now: Date; siteUrl: string; recent: RecentPost[]; cards: Card[]; extra: string[] }): DigestLine[] {
  const { now, siteUrl, recent, cards, extra } = input;
  const day = recent.filter((p) => now.getTime() - Date.parse(p.createdAt) < 86400_000);
  const out: DigestLine[] = [{ type: "heading", text: `Обновлено ${fmt(now)}` }];

  out.push({ type: "heading", text: `Опубликовано за сутки: ${day.length} · за неделю: ${recent.length}` });
  for (const p of day) out.push({ type: "link", text: p.title ?? p.excerpt.slice(0, 80), url: `${siteUrl}/ru/posts/${p.slug}` });

  const review = cards.filter((c) => c.status === "review");
  out.push({ type: "heading", text: `Ждёт решения: ${review.length}` });
  for (const c of review) {
    out.push({ type: "link", text: `${c.title}${c.reviewReason ? ` — ${c.reviewReason}` : ""}`, url: `https://www.notion.so/${c.id.replace(/-/g, "")}` });
  }

  const reasons = new Map<string, number>();
  for (const c of cards) if (c.status === "rejected" && c.reviewReason) reasons.set(c.reviewReason, (reasons.get(c.reviewReason) ?? 0) + 1);
  if (reasons.size) {
    out.push({ type: "heading", text: "Причины отклонения" });
    for (const [r, n] of [...reasons].sort((a, b) => b[1] - a[1]).slice(0, 5)) out.push({ type: "text", text: `${r} — ${n}` });
  }

  if (extra.length) {
    out.push({ type: "heading", text: "Из запуска" });
    for (const line of extra) out.push({ type: "text", text: line });
  }
  return out;
}

function toBlock(l: DigestLine): any {
  if (l.type === "heading") return { object: "block", type: "heading_3", heading_3: { rich_text: richText(l.text) } };
  if (l.type === "link") return { object: "block", type: "bulleted_list_item", bulleted_list_item: { rich_text: richText(l.text, l.url) } };
  return { object: "block", type: "paragraph", paragraph: { rich_text: richText(l.text) } };
}

/** Replaces the whole content of the «Сводка» page. */
export async function writeDigest(http: NotionHttp, pageId: string, lines: DigestLine[]) {
  let cursor: string | undefined;
  const old: string[] = [];
  do {
    const res = await http.request("GET", `/blocks/${pageId}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ""}`);
    old.push(...res.results.map((b: any) => b.id));
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  for (const id of old) await http.request("DELETE", `/blocks/${id}`);
  const blocks = lines.map(toBlock);
  for (let i = 0; i < blocks.length; i += 100) {
    await http.request("PATCH", `/blocks/${pageId}/children`, { children: blocks.slice(i, i + 100) });
  }
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/digest.test.ts`
Expected: passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/digest.ts parser/src/newsroom/digest.test.ts
git commit -m "feat(parser): «Сводка» digest page"
```

---

### Task 20: Media upload by URL and generation

**Files:**
- Create: `parser/src/newsroom/media.ts`
- Test: `parser/src/newsroom/media.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/media.test.ts
import { describe, it, expect, vi } from "vitest";
import { uploadFromUrl, MAX_IMAGE_BYTES } from "./media";

const img = (bytes: number, type = "image/jpeg") =>
  new Response(new Uint8Array(bytes), { status: 200, headers: { "content-type": type } });

describe("uploadFromUrl", () => {
  it("downloads an image and stores it under a content-hash key", async () => {
    const upload = vi.fn(async (_b: Buffer, key: string) => `https://cdn/${key}`);
    const url = await uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => img(10)), upload });
    expect(url).toMatch(/^https:\/\/cdn\/assets\/library\/[0-9a-f]{16}\.jpg$/);
    expect(upload.mock.calls[0][2]).toBe("image/jpeg");
  });

  it("rejects non-images", async () => {
    await expect(uploadFromUrl("https://site/a", { fetchImpl: vi.fn(async () => img(10, "text/html")), upload: vi.fn() }))
      .rejects.toThrow("not an image: text/html");
  });

  it("rejects files over the size limit", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => img(MAX_IMAGE_BYTES + 1)), upload: vi.fn() }))
      .rejects.toThrow("image too large");
  });

  it("rejects HTTP errors", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => new Response("", { status: 403 })), upload: vi.fn() }))
      .rejects.toThrow("download failed: 403");
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/media.test.ts`
Expected: FAIL — cannot find module `./media`.

- [ ] **Step 3: Implement**

```ts
// parser/src/newsroom/media.ts
import crypto from "crypto";
import OpenAI from "openai";

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif", "image/avif": ".avif" };

type Upload = (buffer: Buffer, key: string, contentType: string) => Promise<string>;

/** Downloads one image file (the agent found its URL in Chrome) and stores it in S3. */
export async function uploadFromUrl(url: string, deps: { fetchImpl?: typeof fetch; upload: Upload }): Promise<string> {
  const f = deps.fetchImpl ?? fetch;
  const res = await f(url, { headers: { "user-agent": "Mozilla/5.0 (Macintosh) PokerLifeNewsroom/1.0", accept: "image/*" } });
  if (!res.ok) throw new Error(`download failed: ${res.status}`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!type.startsWith("image/")) throw new Error(`not an image: ${type || "unknown"}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_IMAGE_BYTES) throw new Error("image too large");
  const hash = crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 16);
  return deps.upload(buffer, `assets/library/${hash}${EXT[type] ?? ".img"}`, type);
}

/** Cover image without people (spec: never generate faces of real people). */
export async function generateImage(prompt: string, deps: { upload: Upload; client?: OpenAI }): Promise<string> {
  const client = deps.client ?? new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const res = await client.images.generate({
    model: "gpt-image-1",
    prompt: `${prompt}\n\nStrictly no people, no faces, no text, no logos. Moody, dark, cinematic poker atmosphere.`,
    size: "1536x1024",
  });
  const b64 = res.data?.[0]?.b64_json;
  if (!b64) throw new Error("image generation returned no data");
  const buffer = Buffer.from(b64, "base64");
  const hash = crypto.createHash("sha1").update(buffer).digest("hex").slice(0, 16);
  return deps.upload(buffer, `assets/generated/${hash}.png`, "image/png");
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/media.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add parser/src/newsroom/media.ts parser/src/newsroom/media.test.ts
git commit -m "feat(parser): media upload by URL and cover generation"
```

---

### Task 21: CLI argument parsing and entry point

**Files:**
- Create: `parser/src/newsroom/args.ts`
- Test: `parser/src/newsroom/args.test.ts`
- Create: `parser/src/newsroom/cli.ts`

- [ ] **Step 1: Write the failing test**

```ts
// parser/src/newsroom/args.test.ts
import { describe, it, expect } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { parseArgs, readJsonInput } from "./args";

describe("parseArgs", () => {
  it("splits command, positionals and flags", () => {
    expect(parseArgs(["cards", "list", "--status", "found", "--limit", "5", "--dry-run"])).toEqual({
      cmd: "cards list", positional: [], flags: { status: "found", limit: "5", "dry-run": true },
    });
    expect(parseArgs(["cards", "get", "abc"])).toEqual({ cmd: "cards get", positional: ["abc"], flags: {} });
    expect(parseArgs(["recent", "--hours=24"])).toEqual({ cmd: "recent", positional: [], flags: { hours: "24" } });
  });
});

describe("readJsonInput", () => {
  it("reads --json inline", () => {
    expect(readJsonInput({ json: '{"a":1}' })).toEqual({ a: 1 });
  });
  it("reads --json-file", () => {
    const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "j-")), "x.json");
    fs.writeFileSync(f, '{"b":2}');
    expect(readJsonInput({ "json-file": f })).toEqual({ b: 2 });
  });
  it("fails clearly without input", () => {
    expect(() => readJsonInput({})).toThrow("pass --json '<object>' or --json-file <path>");
  });
});
```

- [ ] **Step 2: Run it to make sure it fails**

Run: `cd parser && npx vitest run src/newsroom/args.test.ts`
Expected: FAIL — cannot find module `./args`.

- [ ] **Step 3: Implement args**

```ts
// parser/src/newsroom/args.ts
import fs from "fs";

const SINGLE = new Set(["recent"]);

export function parseArgs(argv: string[]) {
  const words: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const [k, v] = a.slice(2).split(/=(.*)/s, 2);
      if (v !== undefined) flags[k] = v;
      else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith("--")) flags[k] = argv[++i];
      else flags[k] = true;
    } else words.push(a);
  }
  const n = SINGLE.has(words[0]) ? 1 : 2;
  return { cmd: words.slice(0, n).join(" "), positional: words.slice(n), flags };
}

export function readJsonInput(flags: Record<string, string | true>): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  if (typeof flags.json === "string") return JSON.parse(flags.json);
  if (typeof flags["json-file"] === "string") return JSON.parse(fs.readFileSync(flags["json-file"], "utf8"));
  throw new Error("pass --json '<object>' or --json-file <path>");
}
```

- [ ] **Step 4: Run the test**

Run: `cd parser && npx vitest run src/newsroom/args.test.ts`
Expected: passed.

- [ ] **Step 5: Implement the CLI entry**

```ts
// parser/src/newsroom/cli.ts
/* eslint-disable @typescript-eslint/no-explicit-any */
import "dotenv/config";
import fs from "fs";
import { parseArgs, readJsonInput } from "./args";
import { agentApiFromEnv } from "./agentApi";
import { notionHttpFromEnv } from "./notion/http";
import { cardsRepoFromEnv } from "./cards";
import { publishCard } from "./publish";
import { setupNotion, cleanupNotion } from "./admin";
import { buildDigest, writeDigest } from "./digest";
import { uploadFromUrl, generateImage } from "./media";
import { uploadBuffer } from "../lib/s3";
import type { Status, Flow } from "./card";

const HELP = `newsroom <command> — the agents' only way to Notion and the PokerLife API. Output: JSON on stdout.

cards list [--status S] [--flow web|tg|data] [--limit N] [--include-locked]
cards get <id>
cards claim <id> --agent NAME
cards create --agent NAME --note TEXT --json '{title,flow,status,...,ru,en,sources,media}'
cards update <id> --agent NAME --note TEXT --json '{status?,...,ru?,en?,sources?,media?}'
cards publish <id> --agent NAME
posts get|hide <slug> [--reason TEXT]
posts update <slug> --json '{...}'
players index
players upsert --json '{nameEn,...}'
players update <slug> --json '{...}'
players merge --keep SLUG --remove SLUG
players results-add <slug> --json '{"results":[...]}'
players results-clear <slug> --source HENDONMOB|MANUAL
festivals list [--live]
festivals sync --json '{"festival":{slug,...},"events":[...]}'
festivals update <slug> --json '{...}'
channels add --json '{username, playerSlug | mediaSource:{slug,...}, movePosts?}'
channels remove <username>
media-sources list
media-sources update <slug> --json '{...}'
media find [--player SLUG] [--festival SLUG] [--tag T]
media upload <url> [--player SLUG] [--festival SLUG] [--credit TEXT] [--source-url URL] [--tag T]
media generate --prompt TEXT [--festival SLUG] [--tag T]
media add --json '{url, sourceUrl?, credit?, kind?, playerSlug?, festivalSlug?, tags?}'
recent [--hours N]
state get|set <key> [--value V]
notion setup
notion cleanup [--dry-run] [--yes]
notion digest [--extra-file PATH]`;

function need(flags: Record<string, string | true>, name: string): string {
  const v = flags[name];
  if (typeof v !== "string" || !v) throw new Error(`--${name} is required`);
  return v;
}
const enc = encodeURIComponent;

async function main() {
  const { cmd, positional, flags } = parseArgs(process.argv.slice(2));
  const api = () => agentApiFromEnv();
  const repo = () => cardsRepoFromEnv(notionHttpFromEnv());
  const id = positional[0];

  switch (cmd) {
    case "cards list":
      return repo().list({
        status: flags.status as Status | undefined,
        flow: flags.flow as Flow | undefined,
        limit: flags.limit ? Number(flags.limit) : undefined,
        includeLocked: flags["include-locked"] === true,
      });
    case "cards get": return repo().get(id);
    case "cards claim": return repo().claim(id, need(flags, "agent"));
    case "cards create": return repo().create(readJsonInput(flags), need(flags, "agent"), need(flags, "note"));
    case "cards update": return repo().update(id, readJsonInput(flags), need(flags, "agent"), need(flags, "note"));
    case "cards publish": return publishCard(repo(), api(), id, need(flags, "agent"));

    case "posts get": return api().get(`/agent/posts/${enc(id)}`);
    case "posts update": return api().patch(`/agent/posts/${enc(id)}`, readJsonInput(flags));
    case "posts hide": return api().patch(`/agent/posts/${enc(id)}`, { published: false });

    case "players index": return api().get("/agent/players");
    case "players upsert": return api().post("/agent/players", readJsonInput(flags));
    case "players update": return api().patch(`/agent/players/${enc(id)}`, readJsonInput(flags));
    case "players merge": return api().post("/agent/players/merge", { keep: need(flags, "keep"), remove: need(flags, "remove") });
    case "players results-add": return api().post(`/agent/players/${enc(id)}/results`, readJsonInput(flags));
    case "players results-clear": return api().del(`/agent/players/${enc(id)}/results?source=${enc(need(flags, "source"))}`);

    case "festivals list": return api().get(`/agent/festivals${flags.live ? "?liveCoverage=true" : ""}`);
    case "festivals sync": return api().post("/agent/festivals", readJsonInput(flags));
    case "festivals update": return api().patch(`/agent/festivals/${enc(id)}`, readJsonInput(flags));

    case "channels add": return api().post("/agent/channels", readJsonInput(flags));
    case "channels remove": return api().del(`/agent/channels/${enc(id)}`);
    case "media-sources list": return api().get("/agent/media-sources");
    case "media-sources update": return api().patch(`/agent/media-sources/${enc(id)}`, readJsonInput(flags));

    case "media find": {
      const q = new URLSearchParams();
      for (const k of ["player", "festival", "tag"]) if (typeof flags[k] === "string") q.set(k, flags[k] as string);
      return api().get(`/agent/media?${q}`);
    }
    case "media upload": {
      const url = await uploadFromUrl(id, { upload: uploadBuffer });
      return api().post("/agent/media", {
        url, kind: "PHOTO", sourceUrl: (flags["source-url"] as string) ?? id,
        ...(typeof flags.credit === "string" ? { credit: flags.credit } : {}),
        ...(typeof flags.player === "string" ? { playerSlug: flags.player } : {}),
        ...(typeof flags.festival === "string" ? { festivalSlug: flags.festival } : {}),
        ...(typeof flags.tag === "string" ? { tags: [flags.tag] } : {}),
      });
    }
    case "media generate": {
      const url = await generateImage(need(flags, "prompt"), { upload: uploadBuffer });
      return api().post("/agent/media", {
        url, kind: "GENERATED", credit: "Иллюстрация: PokerLife",
        ...(typeof flags.festival === "string" ? { festivalSlug: flags.festival } : {}),
        ...(typeof flags.tag === "string" ? { tags: [flags.tag] } : {}),
      });
    }

    case "media add": return api().post("/agent/media", readJsonInput(flags));

    case "recent": return api().get(`/agent/recent?hours=${enc(String(flags.hours ?? "72"))}`);
    case "state get": return api().get(`/agent/state/${enc(id)}`);
    case "state set": return api().put(`/agent/state/${enc(id)}`, { value: need(flags, "value") });

    case "notion setup": return setupNotion(notionHttpFromEnv(), process.env.NOTION_DATABASE_ID!);
    case "notion cleanup":
      return cleanupNotion(repo(), {
        retentionDays: Number(process.env.NOTION_RETENTION_DAYS ?? 7),
        reviewTimeoutHours: Number(process.env.REVIEW_TIMEOUT_HOURS ?? 168),
        dryRun: flags["dry-run"] === true,
        yes: flags.yes === true,
        maxArchive: 100,
      });
    case "notion digest": {
      const pageId = process.env.NOTION_DIGEST_PAGE_ID;
      if (!pageId) throw new Error("NOTION_DIGEST_PAGE_ID is not set");
      const extra = typeof flags["extra-file"] === "string"
        ? fs.readFileSync(flags["extra-file"], "utf8").split("\n").map((l) => l.trim()).filter(Boolean)
        : [];
      const [recent, cards] = await Promise.all([api().get<any[]>("/agent/recent?hours=168"), repo().listAll()]);
      const lines = buildDigest({ now: new Date(), siteUrl: process.env.SITE_URL ?? "https://pokerlife.ru", recent, cards, extra });
      await writeDigest(notionHttpFromEnv(), pageId, lines);
      return { ok: true, lines: lines.length };
    }
    default:
      process.stdout.write(`${HELP}\n`);
      if (cmd) process.exitCode = 2;
      return undefined;
  }
}

main()
  .then((out) => {
    if (out !== undefined) process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  })
  .catch((err: any) => {
    process.stderr.write(`${JSON.stringify({ error: err?.message ?? String(err), status: err?.status })}\n`);
    process.exit(1);
  });
```

- [ ] **Step 6: Type check and help output**

Run: `cd parser && npx tsc --noEmit && npm run -s newsroom`
Expected: no type errors; the help text is printed (exit code 0).

Run: `cd parser && npm run -s newsroom -- cards nope; echo "exit=$?"`
Expected: help text, `exit=2`.

- [ ] **Step 7: Commit**

```bash
git add parser/src/newsroom/args.ts parser/src/newsroom/args.test.ts parser/src/newsroom/cli.ts
git commit -m "feat(parser): newsroom CLI entry with all agent commands"
```

---

### Task 22: Parser runtime — new card format, per-channel TG state, remove old sync and scrapers

**Files:**
- Create: `parser/src/lib/lang.ts`
- Test: `parser/src/lib/lang.test.ts`
- Create: `parser/src/lib/tgState.ts`
- Test: `parser/src/lib/tgState.test.ts`
- Modify: `parser/src/notion/client.ts` (rewrite)
- Modify: `parser/src/index.ts`
- Modify: `parser/src/scripts/import-notion-local.ts`
- Modify: `parser/package.json` (scripts)
- Delete: `parser/src/sync/`, `parser/src/scraper/`

- [ ] **Step 1: Write failing tests for language detection and state migration**

```ts
// parser/src/lib/lang.test.ts
import { describe, it, expect } from "vitest";
import { detectLang } from "./lang";

describe("detectLang", () => {
  it("detects Russian", () => expect(detectLang("Сыграл финалку на Triton, $480K")).toBe("ru"));
  it("detects English", () => expect(detectLang("Won the $25K PLO at Triton")).toBe("en"));
  it("defaults to ru for empty or symbol-only text", () => expect(detectLang("🔥🔥 $$$")).toBe("ru"));
});
```

```ts
// parser/src/lib/tgState.test.ts
import { describe, it, expect } from "vitest";
import { migrateLegacyState, channelKey } from "./tgState";

describe("migrateLegacyState", () => {
  it("writes per-channel keys that do not exist yet and marks the legacy key", async () => {
    const store = new Map<string, string>([
      ["tg_poll_state", JSON.stringify({ Inner: 120, media_x: 55 })],
      [channelKey("media_x"), "60"],
    ]);
    const io = { get: async (k: string) => store.get(k) ?? null, set: async (k: string, v: string) => { store.set(k, v); } };
    await migrateLegacyState(io);
    expect(store.get(channelKey("inner"))).toBe("120");
    expect(store.get(channelKey("media_x"))).toBe("60"); // newer per-channel value wins
    expect(store.get("tg_poll_state")).toBe('"migrated"');
    await migrateLegacyState(io); // idempotent
    expect(store.get(channelKey("inner"))).toBe("120");
  });
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `cd parser && npx vitest run src/lib/lang.test.ts src/lib/tgState.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 3: Implement both**

```ts
// parser/src/lib/lang.ts
/** Cheap RU/EN guess for TG posts: share of Cyrillic among letters. */
export function detectLang(text: string): "ru" | "en" {
  const letters = text.match(/\p{L}/gu) ?? [];
  if (!letters.length) return "ru";
  const cyr = letters.filter((c) => /\p{Script=Cyrillic}/u.test(c)).length;
  return cyr / letters.length >= 0.3 ? "ru" : "en";
}
```

```ts
// parser/src/lib/tgState.ts
export const LEGACY_KEY = "tg_poll_state";
export const channelKey = (username: string) => `tg:${username.replace(/^@/, "").toLowerCase()}`;

interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

/** One-time move from the shared JSON map to per-channel keys (so commands and the poller never overwrite each other). */
export async function migrateLegacyState(store: Store): Promise<void> {
  const raw = await store.get(LEGACY_KEY);
  if (!raw || raw === '"migrated"') return;
  let map: Record<string, number> = {};
  try {
    map = JSON.parse(raw);
  } catch { /* unreadable → nothing to migrate */ }
  for (const [username, lastId] of Object.entries(map)) {
    const key = channelKey(username);
    if ((await store.get(key)) === null) await store.set(key, String(lastId));
  }
  await store.set(LEGACY_KEY, '"migrated"');
}
```

- [ ] **Step 4: Run the tests**

Run: `cd parser && npx vitest run src/lib/lang.test.ts src/lib/tgState.test.ts`
Expected: all passed.

- [ ] **Step 5: Rewrite `parser/src/notion/client.ts`** (only `createNotionPost` stays; it writes the desk format)

```ts
// parser/src/notion/client.ts
import { createNotionHttp } from "../newsroom/notion/http";
import { cardPropsPatch, P } from "../newsroom/card";
import { headingBlock, renderSection, SECTION_ORDER } from "../newsroom/body";
import { detectLang } from "../lib/lang";

export interface CreatePostParams {
  tgMessageId: string;
  tgChannelId: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
  text: string;
  transcription?: string;
  mediaUrls: string[];
  date: Date;
}

const rt = (s: string) => ({ rich_text: s ? [{ type: "text", text: { content: s.slice(0, 2000) } }] : [] });

/** New TG message → desk card (Flow=tg, Status=draft) with the text under ## RU or ## EN. */
export async function createNotionPost(params: CreatePostParams): Promise<string> {
  const { tgMessageId, tgChannelId, playerSlug, mediaSourceSlug, text, transcription, mediaUrls, date } = params;
  const http = createNotionHttp({ token: process.env.NOTION_TOKEN! });
  const lang = detectLang(text || transcription || "");
  const body = [text, transcription ? `🎙 Транскрипция:\n${transcription}` : ""].filter(Boolean).join("\n\n");
  const sections = { ru: lang === "ru" ? body : null, en: lang === "en" ? body : null, sources: [], media: [], log: [`${new Date().toISOString()} · parser · draft · TG-канал ${tgChannelId}`] };

  const page = await http.request("POST", "/pages", {
    parent: { database_id: process.env.NOTION_DATABASE_ID! },
    properties: {
      ...cardPropsPatch({ title: (text || transcription || `Post ${tgMessageId}`).replace(/\s+/g, " ").slice(0, 80), flow: "tg", status: "draft", category: "LIFE", attempts: 0 }),
      [P.tgMessageId]: rt(tgMessageId),
      [P.tgChannelId]: rt(tgChannelId),
      [P.playerSlug]: rt(playerSlug ?? ""),
      [P.mediaSourceSlug]: rt(mediaSourceSlug ?? ""),
      [P.mediaUrls]: rt(JSON.stringify(mediaUrls)),
      [P.tgDate]: { date: { start: date.toISOString() } },
    },
    children: SECTION_ORDER.flatMap((k) => [headingBlock(k), ...renderSection(k, sections)]).slice(0, 100),
  });
  return page.id;
}
```

- [ ] **Step 6: Update `parser/src/index.ts`**
  - Remove imports of `syncNotionToDB` and `startScraperScheduler`, the `STATE_KEY`, `PollState`, `loadState`, `saveState` code, `NOTION_POLL_INTERVAL`, the Notion `setInterval`, the `await syncNotionToDB();` call and `startScraperScheduler();`.
  - Add imports: `import { channelKey, migrateLegacyState } from "./lib/tgState";`
  - At the start of `main()` add: `await migrateLegacyState({ get: getConfig, set: setConfig });`
  - In `pollTelegram`, replace the state handling: drop `loadState()` from the `Promise.all`, and inside the loop use

```ts
  for (const { username, playerSlug, mediaSourceSlug } of channels) {
    const key = channelKey(username);
    const minId = Number(await getConfig(key)) || 0;
    let lastId = minId;
    try {
      const messages = await fetchChannelMessages(client, username, 50, minId);
      // ... unchanged message handling ...
        const msgId = Number(msg.id);
        if (!Number.isNaN(msgId) && msgId > lastId) lastId = msgId;
      // after the for-loop over messages:
      if (lastId > minId) await setConfig(key, String(lastId));
    } catch (err) {
      console.error(`[tg] Error processing @${username}:`, err);
    }
  }
```

  and remove the trailing `await saveState(state);` (keep `await saveCurrentSession();`).
  - Update the final log line to: `` `✅ Running — TG poll every ${TG_POLL_INTERVAL / 60000}m` ``.

- [ ] **Step 7: Remove the old sync and scrapers**

```bash
git rm -r parser/src/sync parser/src/scraper
```

In `parser/package.json` delete the scripts `seed:players`, `import:players`, `import:events`. Delete `parser/import/` only after confirming it holds nothing but the saved HendonMob HTML samples: `ls parser/import/*` (expected: `events/*.html`, `players/*.html`), then `git rm -r parser/import`.

- [ ] **Step 8: Point `import-notion-local.ts` at `/agent/posts`** — in `parser/src/scripts/import-notion-local.ts`:
  - Replace `const SYNC_SECRET = process.env.SYNC_SECRET!;` with `const AGENT_SECRET = process.env.AGENT_SECRET!;`
  - In `localSlugs`, use headers `{ "x-agent-secret": AGENT_SECRET }` and paths `/agent/players` and `/agent/media-sources` (update the two `localSlugs(...)` calls in `main`).
  - Read the title from either name: `const body = text(p.Title ?? p.Text);`
  - Change the POST to `${API_URL}/agent/posts` with header `"x-agent-secret": AGENT_SECRET`, and the body to:

```ts
      body: JSON.stringify({
        notionPageId: page.id,
        origin: "TG",
        tgMessageId,
        tgChannelId: text(p.TgChannelId),
        ...(playerSlug && players.has(playerSlug) ? { mainPlayerSlug: playerSlug, playerSlugs: [playerSlug] } : {}),
        ...(mediaSourceSlug && sources.has(mediaSourceSlug) ? { mediaSourceSlug } : {}),
        text: body,
        category: p.Category?.select?.name ?? "LIFE",
        mediaUrls: urls,
        ...(p.TgDate?.date?.start ? { date: p.TgDate.date.start } : {}),
      }),
```

  - Update the header comment: `copies every row of the Notion desk into the local API (POST /agent/posts)`.

- [ ] **Step 9: Type check and run all parser tests**

Run: `cd parser && npx tsc --noEmit && npx vitest run`
Expected: no type errors; all test files pass.

- [ ] **Step 10: Commit**

```bash
git add -A parser
git commit -m "feat(parser): desk-format TG cards, per-channel poll state; drop Notion→DB sync and HendonMob scrapers"
```

---

### Task 23: Env, compose, docs

**Files:**
- Modify: `.env.example`
- Modify: `parser/.env.example`
- Modify: `docker-compose.yml`

- [ ] **Step 1: Root `.env.example`** — after the `SYNC_SECRET=` line add:

```bash
# Newsroom agents: only the local CLI (parser/.env) holds this; never the same value as SYNC_SECRET
AGENT_SECRET=replace_with_random_secret
```

- [ ] **Step 2: `docker-compose.yml`** — in the `api` service `environment:` add `AGENT_SECRET: ${AGENT_SECRET}` under `SYNC_SECRET`. The `parser` service does **not** get it (agents run locally).

- [ ] **Step 3: `parser/.env.example`** — replace its content with placeholders only (the current file contains real-looking values for `TELEGRAM_API_HASH` and `SYNC_SECRET`):

```bash
# Telegram — https://my.telegram.org/apps
TELEGRAM_API_ID=
TELEGRAM_API_HASH=

# Notion — https://www.notion.so/my-integrations
NOTION_TOKEN=secret_xxxx
NOTION_DATABASE_ID=xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
# «Сводка» page for the newsroom digest
NOTION_DIGEST_PAGE_ID=
NOTION_RETENTION_DAYS=7
REVIEW_TIMEOUT_HOURS=168

# Internal API
API_URL=http://localhost:4000
SYNC_SECRET=replace_with_random_secret
# Newsroom CLI only (local machine)
AGENT_SECRET=replace_with_random_secret
SITE_URL=https://pokerlife.ru

# Image generation for the photo-editor
OPENAI_API_KEY=

# S3 storage (novps.io)
S3_ENDPOINT=https://s3.novps.io
S3_REGION=us-east-1
S3_BUCKET=pokerlife-stories
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_PUBLIC_URL=https://s3.novps.io/pokerlife-stories
```

- [ ] **Step 4: Commit**

```bash
git add .env.example parser/.env.example docker-compose.yml
git commit -m "chore: AGENT_SECRET and newsroom env vars; scrub real values from parser/.env.example"
```

---

### Task 24: End-to-end check against real Notion (with the user)

This task touches the user's real Notion database. Ask before Step 3 and before Step 5.

- [ ] **Step 1: Local env** — make sure `parser/.env` has `AGENT_SECRET` (same value as `api/.env`), `NOTION_TOKEN`, `NOTION_DATABASE_ID`, `API_URL=http://localhost:4000`, and `api` is running (`cd api && npm run dev`).

- [ ] **Step 2: Read-only sanity**

Run: `cd parser && npm run -s newsroom -- players index | head -20`
Expected: JSON array of players.
Run: `cd parser && npm run -s newsroom -- recent --hours 168 | head -20`
Expected: JSON array (possibly empty).

- [ ] **Step 3: Schema setup (ask the user first — it renames `Text`→`Title`, sets `Status=published` on cards with `Published=✓`, removes the `Published` checkbox)**

Run: `cd parser && npm run -s newsroom -- notion setup`
Expected: `{"changed":[...],"migratedPublished":N}`. Run again → `{"changed":[],"migratedPublished":0}`.

- [ ] **Step 4: Round trip on a test card**

```bash
cd parser
ID=$(npm run -s newsroom -- cards create --agent test --note "e2e" --json '{"title":"E2E тест","flow":"web","status":"found","ru":"Проверка.","sources":["https://example.com"]}' | node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>console.log(JSON.parse(d).id))')
npm run -s newsroom -- cards claim $ID --agent editor
npm run -s newsroom -- cards update $ID --agent editor --note "назначено" --json '{"status":"assigned","players":[]}'
npm run -s newsroom -- cards update $ID --agent writer --note "написано" --json '{"status":"written","ru":"Готовый текст.\n\nВторой абзац."}'
npm run -s newsroom -- cards get $ID
```

Expected: the final `cards get` shows `status: "written"`, `sections.ru` with two paragraphs and 3 journal lines. Open the card in Notion: headings RU / EN / Источники / Медиа / Журнал are visible. Then `npm run -s newsroom -- cards update $ID --agent test --note "e2e done" --json '{"status":"rejected","reviewReason":"e2e"}'`.

- [ ] **Step 5: Cleanup dry run (ask the user before any non-dry run — the first real run deletes every card older than 7 days)**

Run: `cd parser && npm run -s newsroom -- notion cleanup --dry-run`
Expected: `{"dryRun":true,"timedOutReview":X,"archived":Y}`. Report X and Y to the user; run without `--dry-run` (and `--yes` if Y > 100) only after they agree.

- [ ] **Step 6: Digest** — the user creates an empty Notion page «Сводка», shares it with the integration and puts its id into `NOTION_DIGEST_PAGE_ID`. Then:

Run: `cd parser && npm run -s newsroom -- notion digest`
Expected: `{"ok":true,"lines":N}` and the page shows the summary.

- [ ] **Step 7: Final full check**

Run: `cd api && npx tsc --noEmit && npx vitest run && cd ../parser && npx tsc --noEmit && npx vitest run`
Expected: everything green.

---

## Phase C — Web

### Task 25: Show agent post fields on the site (title, players, sources, photo credit)

Web conventions: Next.js 16 App Router, next-intl (`messages/ru.json`, `messages/en.json`), Tailwind v4, tests `cd web && npx vitest run <file>`. Read `web/AGENTS.md` first.

**Files:**
- Modify: `web/src/types/api.ts`
- Modify: `web/src/lib/derive.ts` (+ `web/src/lib/derive.test.ts`)
- Create: `web/src/components/feed/post-extras.tsx`
- Modify: `web/src/components/feed/use-post-actions.ts`, `post-modal.tsx`, `post-page-view.tsx`
- Modify: `web/src/components/players/post-grid-tile.tsx`
- Modify: `web/src/app/[locale]/posts/[slug]/page.tsx`
- Modify: `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1: Types** — in `web/src/types/api.ts` add to `interface Post` (after `textEn`):

```ts
  /** Set for WEB/DATA posts (rewritten news); TG posts keep the headline in the text */
  title?: string | null;
  titleEn?: string | null;
  origin?: "TG" | "WEB" | "DATA";
  sourceUrls?: string[];
  imageCredit?: string | null;
  /** Every player the post is about (besides the TG author in `player`) */
  players?: Array<{ id: string; slug: string; nameEn: string; nameRu: string | null; photoUrl: string | null }>;
```

and to `interface PlayerPost` (after `text`): `textEn?: string | null; title?: string | null; titleEn?: string | null;`

- [ ] **Step 2: Write the failing test** — append to `web/src/lib/derive.test.ts` (add `postHeadline, sourceHost` to the import from `./derive`):

```ts
describe("postHeadline", () => {
  it("uses the explicit title and keeps the whole text as body", () => {
    expect(postHeadline({ title: "Кленин берёт титул", titleEn: "Klenin wins", text: "Первый абзац.\nВторой.", textEn: "First.\nSecond." }, "ru")).toEqual({
      title: "Кленин берёт титул", excerpt: "Первый абзац. Второй.", body: "Первый абзац.\nВторой.",
    });
    expect(postHeadline({ title: "Кленин", titleEn: "Klenin wins", text: "Текст", textEn: "Text" }, "en").title).toBe("Klenin wins");
  });
  it("falls back to the Russian title on /en when there is no English one", () => {
    expect(postHeadline({ title: "Кленин", titleEn: null, text: "Текст", textEn: null }, "en").title).toBe("Кленин");
  });
  it("derives title from the first line for TG posts", () => {
    expect(postHeadline({ text: "Заголовок\nТело поста" }, "ru")).toEqual({ title: "Заголовок", excerpt: "Тело поста", body: "Тело поста" });
  });
});

describe("sourceHost", () => {
  it("shows a bare host", () => {
    expect(sourceHost("https://www.cardplayer.com/poker-news/1")).toBe("cardplayer.com");
    expect(sourceHost("not a url")).toBe("not a url");
  });
});
```

- [ ] **Step 3: Run it to make sure it fails**

Run: `cd web && npx vitest run src/lib/derive.test.ts`
Expected: FAIL — `postHeadline` is not exported.

- [ ] **Step 4: Implement** — in `web/src/lib/derive.ts` after `postTitleAndExcerpt` add:

```ts
/**
 * Headline, card excerpt and full body for a post.
 * WEB/DATA posts carry an explicit title (RU/EN); TG posts take it from the text's first line.
 */
export function postHeadline(
  post: Pick<Post, "text" | "textEn" | "title" | "titleEn">,
  locale: string,
): { title: string; excerpt: string; body: string } {
  const text = postText(post, locale) ?? "";
  const explicit = (locale === "en" && post.titleEn) || post.title;
  if (explicit) {
    const excerpt = text.split("\n").map(stripMarkdown).filter(Boolean).join(" ");
    return { title: explicit, excerpt, body: text.trim() };
  }
  const { title, excerpt } = postTitleAndExcerpt(text);
  const lines = text.split("\n");
  const first = lines.findIndex((l) => l.trim() !== "");
  return { title, excerpt, body: first === -1 ? "" : lines.slice(first + 1).join("\n").trim() };
}

export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
```

Note: the TG branch reproduces `bodyWithoutTitle` from `post-modal.tsx`; that helper is removed in Step 7.

- [ ] **Step 5: Run the test**

Run: `cd web && npx vitest run src/lib/derive.test.ts`
Expected: all passed.

- [ ] **Step 6: Messages** — in both `web/messages/ru.json` and `web/messages/en.json`, inside `"feed"` add:

```json
    "inPost": "В посте",
    "sources": "Источники",
```

(en: `"inPost": "In this post"`, `"sources": "Sources"`).

- [ ] **Step 7: Extras component and wiring**

```tsx
// web/src/components/feed/post-extras.tsx
"use client";

import { useLocale, useTranslations } from "next-intl";
import type { Post } from "@/types/api";
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { sourceHost } from "@/lib/derive";

/** Mentioned players, sources and photo credit under a post body. Renders nothing for plain TG posts. */
export function PostExtras({ post }: { post: Post }) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const players = (post.players ?? []).filter((p) => p.id !== post.player?.id);
  const sources = post.sourceUrls ?? [];
  if (!players.length && !sources.length && !post.imageCredit) return null;

  return (
    <div className="mt-4 flex flex-col gap-3 text-[13px]">
      {players.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-muted-foreground">{t("inPost")}</span>
          {players.map((p) => (
            <Link
              key={p.id}
              href={`/players/${p.slug}`}
              className="flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pr-3 pl-1 font-semibold transition-colors hover:text-brand"
            >
              <Avatar src={p.photoUrl} name={p.nameEn} className="size-6" />
              {(locale === "ru" && p.nameRu) || p.nameEn}
            </Link>
          ))}
        </div>
      )}
      {sources.length > 0 && (
        <p className="text-muted-foreground">
          {t("sources")}:{" "}
          {sources.map((url, i) => (
            <span key={url}>
              {i > 0 && ", "}
              <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="underline-offset-2 hover:text-brand hover:underline">
                {sourceHost(url)}
              </a>
            </span>
          ))}
        </p>
      )}
      {post.imageCredit && <p className="text-xs text-muted-foreground">{post.imageCredit}</p>}
    </div>
  );
}
```

Wiring:
- `web/src/components/feed/use-post-actions.ts`: import `postHeadline` instead of `postTitleAndExcerpt`; replace `const { title, excerpt } = postTitleAndExcerpt(text);` with `const { title, excerpt, body } = postHeadline(post, locale);` and add `body` to the returned object.
- `web/src/components/feed/post-modal.tsx`: delete the exported `bodyWithoutTitle` function; replace `const body = bodyWithoutTitle(a.text);` with `const body = a.body;`; import `PostExtras` from `./post-extras` and render `<PostExtras post={post} />` directly after every `{body && (<MarkdownText ...>{body}</MarkdownText>)}` block in the file (desktop and mobile branches).
- `web/src/components/feed/post-page-view.tsx`: change the import to `import { Media } from "./post-modal";`, replace `const body = bodyWithoutTitle(a.text);` with `const body = a.body;`, import `PostExtras` and render `<PostExtras post={post} />` right after its `{body && (...)}` block.
- `web/src/components/players/post-grid-tile.tsx`: add `import { useLocale } from "next-intl";`, use `postHeadline` instead of `postTitleAndExcerpt`: `const locale = useLocale(); const { title } = postHeadline(post, locale);`.
- `web/src/app/[locale]/posts/[slug]/page.tsx` `describe()`: replace `postTitleAndExcerpt` with `postHeadline`: `const { title, excerpt } = postHeadline(post, locale);` (keep `text` for the description fallback). Update the import line accordingly.

- [ ] **Step 8: Type check, tests, lint**

Run: `cd web && npx tsc --noEmit && npx vitest run && npx eslint src/components/feed src/lib/derive.ts src/components/players/post-grid-tile.tsx "src/app/[locale]/posts"`
Expected: no errors.

- [ ] **Step 9: Visual check** — with the API from Phase A running and the smoke WEB post from Task 10 re-published (`published: true`, add a `mediaUrls` image and `sourceUrls`), run `cd web && npm run dev`, open `http://localhost:3000/posts/<slug>`: the headline is the post title, body shows the full text, «В посте» chips link to players, «Источники» lists hosts, credit under them. Check `/en/posts/<slug>` shows `titleEn`. A TG post page looks exactly as before.

- [ ] **Step 10: Commit**

```bash
git add web/src web/messages
git commit -m "feat(web): show post title, mentioned players, sources and photo credit"
```

## Not in this plan (later parts)

- Agents (`.claude/agents/*`, `/newsroom`, `newsroom/guides/*`, `newsroom/sources/*`) — Part 2.
- Operator commands (`/channel`, `/player`, `/series`, `/source`, `/post`) — Part 3.
