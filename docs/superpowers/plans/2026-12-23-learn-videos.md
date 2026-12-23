# Видео в «Обучении» — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a `/learn/videos` section with our own teaching videos, filled by the owner through `/video` from their Mac.

**Architecture:** a `LearnVideo` table (one row per video and language) behind public `/learn/videos*` and operator-only `/agent/learn-videos*` routes. The CLI compresses with local ffmpeg, uploads to S3 in parts and writes the row. The web renders a filterable list and a page with a native `<video>` player.

**Tech Stack:** Prisma 7, Express 5, zod contracts, `@aws-sdk/lib-storage`, ffmpeg, Next.js 16, next-intl, TanStack Query, Tailwind v4, vitest.

**Spec:** `docs/superpowers/specs/2026-12-23-learn-videos-design.md`

---

## Rules for the whole plan

- Work only in `/Users/aleks/Documents/PokerLife-learn-videos` (branch `feat/learn-videos`). Never switch branches in `/Users/aleks/Documents/PokerLife`: newsroom runs use it.
- All paths below are relative to that worktree. Before `web` work read `web/AGENTS.md` and the matching guide in `web/node_modules/next/dist/docs/`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Do not push or open a PR without the owner's request.
- Setup once: `for a in api parser web; do (cd $a && npm ci); done; cd api && npx prisma generate`.
- Never run a migration against prod by hand: `entrypoint.sh` runs `prisma migrate deploy` on deploy.

## File map

| File | Responsibility |
|---|---|
| `api/prisma/schema.prisma`, `api/prisma/migrations/20261227120000_learn_video/` | table |
| `api/src/contracts/learnVideos.ts` | response shapes, source of the web types |
| `api/src/lib/learnVideos.ts` | selects, body validation, related order |
| `api/src/routes/learnVideos.ts` | public routes |
| `api/src/routes/agent/learnVideos.ts` | operator routes |
| `parser/src/newsroom/videoEncode.ts` | ffprobe checks, ffmpeg arguments, encoding, poster |
| `parser/src/newsroom/videoUpload.ts` | keys, multipart upload, deletion |
| `parser/src/newsroom/cli.ts`, `guard.ts` | `videos …` commands |
| `.claude/commands/video.md` | the operator's steps |
| `web/src/entities/learn-video/` | queries, pure functions, card, player |
| `web/src/lib/learn/link-title.ts` | title of a `/learn/...` link |
| `web/src/app/[locale]/learn/videos/` | list and video pages |

---

### Task 1: Table and contracts

**Files:**
- Modify: `api/prisma/schema.prisma`, `api/src/contracts/index.ts`, `web/src/types/api.ts`
- Create: `api/prisma/migrations/20261227120000_learn_video/migration.sql`, `api/src/contracts/learnVideos.ts`
- Generated: `web/src/types/contracts.d.ts`

- [ ] **Step 1: Add the model** at the end of `schema.prisma`:

```prisma
enum LearnVideoKind {
  TOURNAMENT
  DEEP_RUN
  HAND
  THEORY
}

/// A teaching video of ours in one language; the RU and EN versions of one video share the slug
model LearnVideo {
  id          String         @id @default(cuid())
  slug        String
  /// ru | en
  lang        String
  kind        LearnVideoKind
  title       String
  description String
  /// Files on our CDN; at least one is set
  url1080     String?
  url720      String?
  posterUrl   String
  durationSec Int
  width       Int
  height      Int
  /// [{ t: seconds, title }], ascending
  chapters    Json           @default("[]")
  /// Site paths "/learn/…"
  links       String[]       @default([])
  festivalId  String?
  festival    Festival?      @relation(fields: [festivalId], references: [id], onDelete: SetNull)
  players     Player[]
  hidden      Boolean        @default(true)
  /// Set when first shown, never changed after
  publishedAt DateTime?
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt

  @@unique([slug, lang])
  @@index([lang, hidden, publishedAt])
}
```

Add `learnVideos LearnVideo[]` to `model Player` (after `marketOutcomes`) and to `model Festival` (after `events`).

- [ ] **Step 2: Create the migration** (its date must sort after `20261226120000_festival_videos`):

```bash
cd api
mkdir -p prisma/migrations/20261227120000_learn_video
git show HEAD:api/prisma/schema.prisma > /private/tmp/claude-501/s/247410727951/scratchpad/before.prisma
npx prisma migrate diff --from-schema /private/tmp/claude-501/s/247410727951/scratchpad/before.prisma --to-schema prisma/schema.prisma --script > prisma/migrations/20261227120000_learn_video/migration.sql
cat prisma/migrations/20261227120000_learn_video/migration.sql
npx prisma generate
```

Expected: `CREATE TYPE "LearnVideoKind"`, `CREATE TABLE "LearnVideo"`, `CREATE TABLE "_LearnVideoToPlayer"`, two `LearnVideo` indexes, foreign keys. No `DROP` and no change to other tables. With the local database up (`docker compose -f docker-compose.dev.yml up -d`), confirm that `api/.env` points at localhost, then run `npx prisma migrate deploy`.

- [ ] **Step 3: Write the contracts** in `api/src/contracts/learnVideos.ts`:

```ts
/** Teaching videos: GET /learn/videos, /learn/videos/:slug, /learn/videos/sitemap (routes/learnVideos.ts). */
import { z } from "zod";
import { isoDate, str } from "./common";

export const learnVideoKindSchema = z.enum(["TOURNAMENT", "DEEP_RUN", "HAND", "THEORY"]);
export const learnVideoLangSchema = z.enum(["ru", "en"]);

/** A row of the list. */
export const learnVideoCardSchema = z.object({
  slug: z.string(),
  kind: learnVideoKindSchema,
  title: z.string(),
  posterUrl: z.string(),
  durationSec: z.int(),
  publishedAt: isoDate,
});

export const learnVideoChapterSchema = z.object({ t: z.int().describe("Start, seconds"), title: z.string() });

export const learnVideoPlayerSchema = z.object({ slug: z.string(), nameEn: z.string(), nameRu: str });
export const learnVideoFestivalSchema = z.object({ slug: z.string(), nameEn: z.string(), nameRu: str });

export const learnVideoDetailSchema = learnVideoCardSchema.extend({
  lang: learnVideoLangSchema,
  langs: z.array(learnVideoLangSchema).describe("Languages the video is visible in"),
  description: z.string(),
  url1080: str,
  url720: str,
  width: z.int(),
  height: z.int(),
  chapters: z.array(learnVideoChapterSchema),
  links: z.array(z.string()).describe("Site paths /learn/…"),
  festival: learnVideoFestivalSchema.nullable(),
  players: z.array(learnVideoPlayerSchema),
  updatedAt: isoDate,
  related: z.array(learnVideoCardSchema).describe("Up to 4: the same kind first, newest first"),
});

export const sitemapLearnVideoSchema = z.object({
  slug: z.string(), lang: learnVideoLangSchema, updatedAt: isoDate, posterUrl: z.string(),
});
```

- [ ] **Step 4: Register them** in `api/src/contracts/index.ts`:

```ts
import {
  learnVideoCardSchema, learnVideoChapterSchema, learnVideoDetailSchema, learnVideoFestivalSchema, learnVideoKindSchema,
  learnVideoLangSchema, learnVideoPlayerSchema, sitemapLearnVideoSchema,
} from "./learnVideos";
```

and, after `MyQuizzes: myQuizzesSchema,`:

```ts
  LearnVideoKind: learnVideoKindSchema,
  LearnVideoLang: learnVideoLangSchema,
  LearnVideoCard: learnVideoCardSchema,
  LearnVideoChapter: learnVideoChapterSchema,
  LearnVideoPlayer: learnVideoPlayerSchema,
  LearnVideoFestival: learnVideoFestivalSchema,
  LearnVideoDetail: learnVideoDetailSchema,
  SitemapLearnVideo: sitemapLearnVideoSchema,
```

In `web/src/types/api.ts` add `LearnVideoCard`, `LearnVideoChapter`, `LearnVideoDetail`, `LearnVideoKind` and `LearnVideoLang` to the `export type { … }` list (alphabetical).

- [ ] **Step 5: Generate and check**

Run: `cd api && npm run contracts && npx tsc --noEmit && npx vitest run src/contracts`
Expected: PASS; `web/src/types/contracts.d.ts` contains `LearnVideoDetail`.

- [ ] **Step 6: Commit** — `git add api web/src/types && git commit -m "feat(api): таблица и контракты видео в обучении"`

---

### Task 2: Validation and related videos

**Files:**
- Create: `api/src/lib/learnVideos.ts`
- Test: `api/src/lib/learnVideos.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { parseLearnVideo, pickRelated, videoStateError } from "./learnVideos";

const url = (n: string) => `https://life-ynoig.cdn.europe.novps.app/assets/learn/a/ru/${n}`;
const full = {
  slug: "final-table", lang: "ru", kind: "TOURNAMENT", title: "Финалка", description: "Текст",
  url1080: url("1-1080.mp4"), url720: url("1-720.mp4"), posterUrl: url("p.jpg"), durationSec: 600, width: 1920, height: 1080,
};

describe("parseLearnVideo", () => {
  it("takes a full body; links and chapters pass through", () => {
    const r = parseLearnVideo({ ...full, chapters: [{ t: 0, title: " Начало " }, { t: 60, title: "Баббл" }], links: ["/learn/strategy/positions"] }, "create");
    expect(r).toEqual({ data: { ...full, chapters: [{ t: 0, title: "Начало" }, { t: 60, title: "Баббл" }], links: ["/learn/strategy/positions"] } });
  });
  it.each([
    [{ slug: "Final Table" }, /slug/],
    [{ lang: "de" }, /lang/],
    [{ kind: "OTHER" }, /kind/],
    [{ title: "  " }, /title/],
    [{ posterUrl: "https://evil.com/p.jpg" }, /posterUrl/],
    [{ durationSec: 0 }, /durationSec/],
    [{ links: ["https://evil.com"] }, /links/],
    [{ links: ["/learn/../admin"] }, /links/],
    [{ chapters: [{ t: 60, title: "b" }, { t: 60, title: "c" }] }, /chapters/],
    [{ chapters: [{ t: 1.5, title: "b" }] }, /chapters/],
    [{ chapters: "x" }, /chapters/],
  ])("refuses %j", (over, message) => {
    const r = parseLearnVideo({ ...full, ...over }, "create");
    expect("error" in r && r.error).toMatch(message);
  });
  it("create needs every required field, update takes any subset but not slug or lang", () => {
    const { title: _title, ...noTitle } = full;
    expect(parseLearnVideo(noTitle, "create")).toEqual({ error: "title is required" });
    expect(parseLearnVideo({ hidden: false }, "update")).toEqual({ data: { hidden: false } });
    expect(parseLearnVideo({ slug: "other" }, "update")).toEqual({ error: "slug and lang cannot be changed" });
    expect(parseLearnVideo({ title: null }, "update")).toEqual({ error: "title cannot be null" });
  });
  it("create ignores hidden: a new video always starts hidden", () => {
    expect(parseLearnVideo({ ...full, hidden: false }, "create")).toEqual({ data: full });
  });
});

describe("videoStateError", () => {
  const ok = { url1080: "a", url720: null, durationSec: 100, chapters: [{ t: 99, title: "x" }] };
  it("wants a file and chapters inside the video", () => {
    expect(videoStateError(ok)).toBeNull();
    expect(videoStateError({ ...ok, url1080: null })).toMatch(/url1080 or url720/);
    expect(videoStateError({ ...ok, durationSec: 99 })).toMatch(/chapters/);
  });
});

describe("pickRelated", () => {
  it("the same kind first, order kept, four at most", () => {
    const v = (slug: string, kind: string) => ({ slug, kind });
    const rows = [v("a", "HAND"), v("b", "THEORY"), v("c", "HAND"), v("d", "THEORY"), v("e", "DEEP_RUN")];
    expect(pickRelated(rows, "THEORY").map((r) => r.slug)).toEqual(["b", "d", "a", "c"]);
  });
});
```

- [ ] **Step 2: Run it** — `cd api && npx vitest run src/lib/learnVideos.test.ts`. Expected: FAIL, cannot find `./learnVideos`.

- [ ] **Step 3: Implement** `api/src/lib/learnVideos.ts`:

```ts
// api/src/lib/learnVideos.ts — teaching videos: what the routes select, how a body is checked, related videos.
import { oneOf, parseFields, type Kind } from "./fields";

export const LEARN_VIDEO_LANGS = ["ru", "en"] as const;
export type LearnVideoLang = (typeof LEARN_VIDEO_LANGS)[number];
export const isLearnVideoLang = (v: unknown): v is LearnVideoLang => LEARN_VIDEO_LANGS.includes(v as LearnVideoLang);

export type Chapter = { t: number; title: string };

/** What the site may show. */
export const VISIBLE = { hidden: false, publishedAt: { not: null } } as const;

export const CARD_SELECT = {
  slug: true, kind: true, title: true, posterUrl: true, durationSec: true, publishedAt: true,
} as const;

export const DETAIL_SELECT = {
  ...CARD_SELECT, lang: true, description: true, url1080: true, url720: true, width: true, height: true, chapters: true,
  links: true, updatedAt: true,
  festival: { select: { slug: true, nameEn: true, nameRu: true } },
  players: { select: { slug: true, nameEn: true, nameRu: true }, orderBy: { nameEn: "asc" } },
} as const;

const REQUIRED = ["slug", "lang", "kind", "title", "description", "posterUrl", "durationSec", "width", "height"] as const;
const FIELDS: Record<string, Kind> = {
  slug: "string", lang: oneOf(LEARN_VIDEO_LANGS), kind: oneOf(["TOURNAMENT", "DEEP_RUN", "HAND", "THEORY"] as const),
  title: "string", description: "string", url1080: "mediaUrl", url720: "mediaUrl", posterUrl: "mediaUrl",
  durationSec: "int", width: "int", height: "int", links: "strings", hidden: "bool",
};
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LINK = /^\/learn(\/[a-z0-9-]+)*$/;

function parseChapters(value: unknown): Chapter[] | null {
  if (value === null) return [];
  if (!Array.isArray(value)) return null;
  const out: Chapter[] = [];
  for (const c of value as { t?: unknown; title?: unknown }[]) {
    const title = typeof c?.title === "string" ? c.title.trim() : "";
    if (!title || !Number.isInteger(c.t) || (c.t as number) < 0) return null;
    if (out.length && (c.t as number) <= out[out.length - 1].t) return null;
    out.push({ t: c.t as number, title });
  }
  return out;
}

/** Column values of a body (festivalSlug / playerSlugs are resolved by the route). */
export function parseLearnVideo(
  body: Record<string, unknown>,
  mode: "create" | "update",
): { data: Record<string, unknown> } | { error: string } {
  if (mode === "update" && (body.slug !== undefined || body.lang !== undefined)) return { error: "slug and lang cannot be changed" };
  const f = parseFields(body, FIELDS, [...REQUIRED, "hidden"]);
  if ("error" in f) return f;
  const { data } = f;
  if (mode === "create") {
    const missing = REQUIRED.find((k) => data[k] === undefined);
    if (missing) return { error: `${missing} is required` };
    delete data.hidden; // a new video always starts hidden
  }
  if (typeof data.slug === "string" && !SLUG.test(data.slug)) return { error: "slug must be lowercase latin words joined by -" };
  for (const k of ["title", "description"]) {
    if (typeof data[k] !== "string") continue;
    data[k] = (data[k] as string).trim();
    if (!data[k]) return { error: `${k} is empty` };
  }
  for (const k of ["durationSec", "width", "height"]) if (data[k] === 0) return { error: `${k} must be positive` };
  const badLink = (data.links as string[] | undefined)?.find((l) => !LINK.test(l));
  if (badLink !== undefined) return { error: `links must be site paths like /learn/strategy/positions, got ${JSON.stringify(badLink)}` };
  if (body.chapters !== undefined) {
    const chapters = parseChapters(body.chapters);
    if (!chapters) return { error: "chapters must be [{t: whole seconds, ascending, title}]" };
    data.chapters = chapters;
  }
  return { data };
}

/** Checks that need the whole row (after an update: the old row with the changes on top). */
export function videoStateError(v: { url1080?: unknown; url720?: unknown; durationSec: number; chapters?: Chapter[] }): string | null {
  if (!v.url1080 && !v.url720) return "url1080 or url720 is required";
  const last = v.chapters?.at(-1);
  if (last && last.t >= v.durationSec) return `chapters must start before the end (${v.durationSec} s), got ${last.t}`;
  return null;
}

/** Up to `n` of `rows` (newest first): the same kind, then the rest. */
export function pickRelated<T extends { kind: string }>(rows: T[], kind: string, n = 4): T[] {
  return [...rows.filter((r) => r.kind === kind), ...rows.filter((r) => r.kind !== kind)].slice(0, n);
}
```

- [ ] **Step 4: Run it** — same command. Expected: PASS.
- [ ] **Step 5: Commit** — `git add api/src/lib && git commit -m "feat(api): проверка данных видео в обучении"`

---

### Task 3: Public routes

**Files:**
- Create: `api/src/routes/learnVideos.ts`
- Modify: `api/src/routes/learn.ts`
- Test: `api/src/routes/learnVideos.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";
import { z } from "zod";

const h = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("../lib/prisma", () => ({ get prisma() { return h.db; } }));

import learnRouter from "./learn";
import { errorHandler } from "../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../test/fakePrisma";
import { learnVideoCardSchema, learnVideoDetailSchema, sitemapLearnVideoSchema } from "../contracts/learnVideos";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use("/learn", learnRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

async function get(spec: FakeSpec, path: string) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path);
  return { status: res.status, body: await res.json() };
}

const row = (over: Record<string, unknown> = {}) => ({
  id: "v1", slug: "final-table", lang: "ru", kind: "TOURNAMENT", title: "Финалка", description: "Текст",
  url1080: "https://cdn/1080.mp4", url720: null, posterUrl: "https://cdn/p.jpg", durationSec: 600, width: 1920, height: 1080,
  chapters: [{ t: 0, title: "Начало" }], links: ["/learn/strategy/positions"], festival: { id: "f1", slug: "wsop", nameEn: "WSOP", nameRu: null },
  players: [{ id: "p1", slug: "ivey", nameEn: "Phil Ivey", nameRu: "Фил Айви" }], hidden: false,
  publishedAt: new Date("2026-12-23T10:00:00Z"), createdAt: new Date("2026-12-23T09:00:00Z"), updatedAt: new Date("2026-12-23T10:00:00Z"), ...over,
});
type Args = { where: Record<string, unknown>; take?: number };

describe("GET /learn/videos", () => {
  it("visible videos of the language, by contract", async () => {
    let args: Args | null = null;
    const r = await get({ "learnVideo.findMany": (a: Args) => { args = a; return [row()]; } }, "/learn/videos?lang=ru&limit=3");
    expect(r.status).toBe(200);
    expect(z.array(z.strictObject(learnVideoCardSchema.shape)).parse(r.body)).toHaveLength(1);
    expect(args).toMatchObject({ where: { lang: "ru", hidden: false, publishedAt: { not: null } }, take: 3 });
  });
  it.each(["/learn/videos", "/learn/videos?lang=de", "/learn/videos/final-table"])("%s → 400 without a language", async (path) => {
    expect((await get({}, path)).status).toBe(400);
  });
});

describe("GET /learn/videos/:slug", () => {
  it("the video with its languages and related, by contract", async () => {
    const other = [row({ slug: "a", kind: "HAND" }), row({ slug: "b" })];
    const r = await get(
      { "learnVideo.findMany": (a: Args) => (a.where.lang ? other : [row(), row({ lang: "en", title: "Final" })]) },
      "/learn/videos/final-table?lang=ru",
    );
    expect(r.status).toBe(200);
    const v = z.strictObject(learnVideoDetailSchema.shape).parse(r.body);
    expect(v.langs).toEqual(["ru", "en"]);
    expect(v.title).toBe("Финалка");
    expect(v.related.map((x) => x.slug)).toEqual(["b", "a"]);
  });
  it("only in the other language → 404 that names it; nowhere → a plain 404", async () => {
    const elsewhere = await get({ "learnVideo.findMany": [row()] }, "/learn/videos/final-table?lang=en");
    expect(elsewhere).toMatchObject({ status: 404, body: { error: "other_language", details: { langs: ["ru"] } } });
    const none = await get({ "learnVideo.findMany": [] }, "/learn/videos/nope?lang=en");
    expect(none).toMatchObject({ status: 404, body: { error: "not_found" } });
  });
});

it("GET /learn/videos/sitemap, by contract", async () => {
  const r = await get({ "learnVideo.findMany": [row()] }, "/learn/videos/sitemap");
  expect(z.array(z.strictObject(sitemapLearnVideoSchema.shape)).parse(r.body)).toHaveLength(1);
});
```

- [ ] **Step 2: Run it** — `cd api && npx vitest run src/routes/learnVideos.test.ts`. Expected: FAIL (404s from the learn router).

- [ ] **Step 3: Implement** `api/src/routes/learnVideos.ts`:

```ts
// api/src/routes/learnVideos.ts — public teaching videos, mounted at /learn/videos (routes/learn.ts).
import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { sendError } from "../lib/httpError";
import { CARD_SELECT, DETAIL_SELECT, LEARN_VIDEO_LANGS, VISIBLE, isLearnVideoLang, pickRelated } from "../lib/learnVideos";
import { prisma } from "../lib/prisma";
import { SITEMAP_CACHE_CONTROL, SITEMAP_SLUGS_MAX } from "../lib/sitemap";

const router = Router();
const NEWEST = [{ publishedAt: "desc" as const }, { id: "asc" as const }];

// GET /learn/videos?lang=ru|en[&limit=] — every visible video of the language, newest first
router.get("/", asyncHandler(async (req, res) => {
  const { lang, limit } = req.query;
  if (!isLearnVideoLang(lang)) {
    sendError(res, 400, "invalid_lang", "lang: ru | en");
    return;
  }
  const n = typeof limit === "string" && /^[1-9]\d{0,2}$/.test(limit) ? Number(limit) : undefined;
  res.json(await prisma.learnVideo.findMany({
    where: { lang, ...VISIBLE }, orderBy: NEWEST, select: CARD_SELECT, ...(n ? { take: n } : {}),
  }));
}));

// GET /learn/videos/sitemap — registered before /:slug (so no video may be called «sitemap»)
router.get("/sitemap", asyncHandler(async (_req, res) => {
  const rows = await prisma.learnVideo.findMany({
    where: VISIBLE, orderBy: NEWEST, take: SITEMAP_SLUGS_MAX, select: { slug: true, lang: true, updatedAt: true, posterUrl: true },
  });
  res.setHeader("Cache-Control", SITEMAP_CACHE_CONTROL);
  res.json(rows);
}));

// GET /learn/videos/:slug?lang= — one video; only in another language → 404 other_language with details.langs
router.get("/:slug", asyncHandler(async (req, res) => {
  const { lang } = req.query;
  if (!isLearnVideoLang(lang)) {
    sendError(res, 400, "invalid_lang", "lang: ru | en");
    return;
  }
  const slug = req.params.slug as string;
  const rows = await prisma.learnVideo.findMany({ where: { slug, ...VISIBLE }, select: DETAIL_SELECT });
  const langs = LEARN_VIDEO_LANGS.filter((l) => rows.some((r) => r.lang === l));
  const video = rows.find((r) => r.lang === lang);
  if (!video) {
    if (langs.length) sendError(res, 404, "other_language", `Video exists only in: ${langs.join(", ")}`, { langs });
    else sendError(res, 404, "not_found", "Video not found");
    return;
  }
  const others = await prisma.learnVideo.findMany({
    where: { lang, slug: { not: slug }, ...VISIBLE }, orderBy: NEWEST, select: CARD_SELECT,
  });
  res.json({ ...video, langs, related: pickRelated(others, video.kind) });
}));

export default router;
```

In `api/src/routes/learn.ts` add `import learnVideosRouter from "./learnVideos";` and, before `export default router;`, `router.use("/videos", learnVideosRouter);`. In `api/src/lib/learnVideos.ts` refuse the reserved slug: `if (data.slug === "sitemap") return { error: "slug «sitemap» is reserved" };` right after the `SLUG` check, and add `[{ slug: "sitemap" }, /reserved/],` to that test's table.

- [ ] **Step 4: Run it** — `npx vitest run src/routes src/lib/learnVideos.test.ts && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** — `git add api/src && git commit -m "feat(api): публичные адреса видео в обучении"`

---

### Task 4: Operator routes

**Files:**
- Create: `api/src/routes/agent/learnVideos.ts`
- Modify: `api/src/routes/agent/index.ts`, `api/src/middleware/agentSecret.ts`, `api/src/lib/revalidate.ts`, `api/src/routes/agent/players.ts:199-235`
- Test: `api/src/routes/agent/learnVideos.test.ts`, `api/src/middleware/agentSecret.test.ts`, `api/src/routes/agent/agentRoutes.test.ts`

- [ ] **Step 1: Write the failing tests.** `api/src/routes/agent/learnVideos.test.ts`:

```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressInfo } from "net";
import type { Server } from "http";
import express from "express";

const h = vi.hoisted(() => ({ db: null as unknown, tags: [] as string[] }));
vi.mock("../../lib/prisma", () => ({ get prisma() { return h.db; } }));
vi.mock("../../lib/revalidate", async (orig) => ({
  ...(await orig<typeof import("../../lib/revalidate")>()),
  revalidateWeb: vi.fn(async (tags: string[]) => { h.tags.push(...tags); }),
}));

import agentRouter from "./index";
import { errorHandler } from "../../middleware/errorHandler";
import { fakePrisma, type FakeSpec } from "../../../test/fakePrisma";

let server: Server;
let base: string;
beforeAll(async () => {
  const app = express();
  app.use(express.json());
  app.use("/agent", agentRouter);
  app.use(errorHandler);
  server = app.listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/agent/learn-videos`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => { process.env.AGENT_SECRET = "s"; delete process.env.AGENT_ADMIN_SECRET; h.tags = []; });

async function call(spec: FakeSpec, method: string, path = "", body?: unknown) {
  h.db = fakePrisma(spec);
  const res = await fetch(base + path, {
    method, headers: { "content-type": "application/json", "x-agent-secret": "s" }, body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const cdn = (n: string) => `https://life-ynoig.cdn.europe.novps.app/assets/learn/final-table/ru/${n}`;
const input = {
  slug: "final-table", lang: "ru", kind: "TOURNAMENT", title: "Финалка", description: "Текст",
  url1080: cdn("1-1080.mp4"), url720: cdn("1-720.mp4"), posterUrl: cdn("p1.jpg"), durationSec: 600, width: 1920, height: 1080,
};
const stored = { id: "v1", ...input, chapters: [], hidden: true, publishedAt: null as Date | null };
type Write = { data: Record<string, unknown> };

describe("POST", () => {
  it("creates a hidden video with its links", async () => {
    let written: Write | null = null;
    const r = await call({
      "learnVideo.findUnique": null, "festival.findUnique": { id: "f1" }, "player.findMany": [{ id: "p1", slug: "ivey" }],
      "learnVideo.create": (a: Write) => { written = a; return { id: "v1" }; },
    }, "POST", "", { ...input, festivalSlug: "wsop", playerSlugs: ["ivey"] });
    expect(r).toEqual({ status: 201, body: { slug: "final-table", lang: "ru", hidden: true } });
    expect(written!.data).toEqual({ ...input, festivalId: "f1", players: { connect: [{ id: "p1" }] } });
  });
  it("409 for a taken slug + language, 400 for an unknown player or series", async () => {
    expect((await call({ "learnVideo.findUnique": { id: "v1" } }, "POST", "", input)).status).toBe(409);
    const player = await call({ "learnVideo.findUnique": null, "player.findMany": [] }, "POST", "", { ...input, playerSlugs: ["nobody"] });
    expect(player).toMatchObject({ status: 400, body: { message: "unknown players: nobody" } });
    const festival = await call({ "learnVideo.findUnique": null, "festival.findUnique": null }, "POST", "", { ...input, festivalSlug: "x" });
    expect(festival).toMatchObject({ status: 400, body: { message: "unknown festival: x" } });
  });
});

describe("PATCH", () => {
  const patch = async (row: unknown, body: unknown) => {
    let written: Write | null = null;
    const r = await call({
      "learnVideo.findUnique": row, "learnVideo.update": (a: Write) => { written = a; return { id: "v1" }; }, "player.findMany": [],
    }, "PATCH", "/final-table/ru", body);
    return { ...r, data: (written as Write | null)?.data };
  };
  it("the first show sets publishedAt and refreshes the pages; showing again keeps the date", async () => {
    const first = await patch(stored, { hidden: false });
    expect(first.data).toEqual({ hidden: false, publishedAt: expect.any(Date) });
    expect(h.tags).toEqual(["learn-videos", "learn-video:final-table"]);
    const again = await patch({ ...stored, publishedAt: new Date("2026-12-01") }, { hidden: false });
    expect(again.data).toEqual({ hidden: false });
  });
  it("returns the replaced files for deletion", async () => {
    const r = await patch(stored, { url1080: cdn("2-1080.mp4"), posterUrl: cdn("p1.jpg") });
    expect(r.body).toEqual({ slug: "final-table", lang: "ru", removed: [cdn("1-1080.mp4")] });
  });
  it("checks the row after the change; [] clears the players", async () => {
    expect((await patch(stored, { url1080: null, url720: null })).status).toBe(400);
    expect((await patch({ ...stored, chapters: [{ t: 500, title: "x" }] }, { durationSec: 400 })).status).toBe(400);
    expect((await patch(stored, { playerSlugs: [] })).data).toEqual({ players: { set: [] } });
  });
  it("404 for an unknown video", async () => expect((await patch(null, { hidden: true })).status).toBe(404));
});

it("DELETE removes the row and returns its files", async () => {
  const r = await call({ "learnVideo.findUnique": stored, "learnVideo.delete": { id: "v1" } }, "DELETE", "/final-table/ru");
  expect(r).toEqual({ status: 200, body: { slug: "final-table", lang: "ru", removed: [input.url1080, input.url720, input.posterUrl] } });
});
```

In `agentSecret.test.ts` add `["POST", "/learn-videos"], ["PATCH", "/learn-videos/a/ru"], ["DELETE", "/learn-videos/a/ru"],` to the «operator-only» table and `["GET", "/learn-videos"],` to the «agents may» table. In the `players/merge` test of `agentRoutes.test.ts` add to `spec`:

```ts
      "learnVideo.findMany": [{ id: "v1" }],
      "learnVideo.update": (a: { where: { id: string }; data: { players: { connect: { id: string } } } }) => {
        moved.push(`video:${a.where.id}->${a.data.players.connect.id}`);
        return { id: "v1" };
      },
```

and expect `["market:r1->k1", "outcome:r1->k1", "video:v1->k1"]`.

- [ ] **Step 2: Run them** — `cd api && npx vitest run src/routes/agent src/middleware`. Expected: FAIL (404s, merge without videos, `adminOnly` false).

- [ ] **Step 3: Add the tags.** In `api/src/lib/revalidate.ts`, inside `TAG`: `learnVideos: "learn-videos",` and `learnVideo: (slug: string) => \`learn-video:${slug}\`,`. Add both names to the comment above it.

- [ ] **Step 4: Implement** `api/src/routes/agent/learnVideos.ts`:

```ts
// api/src/routes/agent/learnVideos.ts — teaching videos for `nr-admin videos …`. The API never touches the files: a
// replaced or deleted one is returned in `removed`, and the CLI deletes it from S3 (parser videoUpload.ts).
import { Router } from "express";
import type { Prisma } from "../../generated/prisma/client";
import { asyncHandler } from "../../lib/asyncHandler";
import { sendError } from "../../lib/httpError";
import { isLearnVideoLang, parseLearnVideo, videoStateError, type Chapter } from "../../lib/learnVideos";
import { prisma } from "../../lib/prisma";
import { TAG, revalidateWeb } from "../../lib/revalidate";

const router = Router();
const FILES = ["url1080", "url720", "posterUrl"] as const;
const FILE_SELECT = { id: true, url1080: true, url720: true, posterUrl: true } as const;
const refresh = (slug: string) => void revalidateWeb([TAG.learnVideos, TAG.learnVideo(slug)]);

/** festivalSlug / playerSlugs → ids; a key that is absent stays untouched, null or [] clears. */
async function resolveLinks(body: Record<string, unknown>): Promise<{ festivalId?: string | null; playerIds?: { id: string }[] } | { error: string }> {
  const out: { festivalId?: string | null; playerIds?: { id: string }[] } = {};
  const { festivalSlug, playerSlugs } = body;
  if (festivalSlug === null) out.festivalId = null;
  else if (festivalSlug !== undefined) {
    if (typeof festivalSlug !== "string") return { error: "festivalSlug must be a string" };
    const f = await prisma.festival.findUnique({ where: { slug: festivalSlug }, select: { id: true } });
    if (!f) return { error: `unknown festival: ${festivalSlug}` };
    out.festivalId = f.id;
  }
  if (playerSlugs !== undefined) {
    if (!Array.isArray(playerSlugs) || playerSlugs.some((s) => typeof s !== "string")) return { error: "playerSlugs must be an array of strings" };
    const slugs = [...new Set(playerSlugs as string[])];
    const found = slugs.length ? await prisma.player.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } }) : [];
    const missing = slugs.filter((s) => !found.some((p) => p.slug === s));
    if (missing.length) return { error: `unknown players: ${missing.join(", ")}` };
    out.playerIds = found.map((p) => ({ id: p.id }));
  }
  return out;
}

// GET /agent/learn-videos — all of them, hidden too
router.get("/learn-videos", asyncHandler(async (_req, res) => {
  const rows = await prisma.learnVideo.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      slug: true, lang: true, kind: true, title: true, description: true, url1080: true, url720: true, posterUrl: true,
      durationSec: true, chapters: true, links: true, hidden: true, publishedAt: true,
      festival: { select: { slug: true } }, players: { select: { slug: true } },
    },
  });
  res.json(rows.map(({ festival, players, ...r }) => ({ ...r, festivalSlug: festival?.slug ?? null, playerSlugs: players.map((p) => p.slug) })));
}));

// POST /agent/learn-videos — create, always hidden
router.post("/learn-videos", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const p = parseLearnVideo(body, "create");
  const error = "error" in p ? p.error : videoStateError(p.data as Parameters<typeof videoStateError>[0]);
  if ("error" in p || error) {
    sendError(res, 400, "invalid_body", error!);
    return;
  }
  const { slug, lang } = p.data as { slug: string; lang: string };
  if (await prisma.learnVideo.findUnique({ where: { slug_lang: { slug, lang } }, select: { id: true } })) {
    sendError(res, 409, "conflict", `video ${slug} (${lang}) already exists: use videos update`);
    return;
  }
  const links = await resolveLinks(body);
  if ("error" in links) {
    sendError(res, 400, "invalid_body", links.error);
    return;
  }
  await prisma.learnVideo.create({
    data: {
      ...(p.data as Prisma.LearnVideoUncheckedCreateInput),
      ...(links.festivalId !== undefined ? { festivalId: links.festivalId } : {}),
      ...(links.playerIds ? { players: { connect: links.playerIds } } : {}),
    },
    select: { id: true },
  });
  res.status(201).json({ slug, lang, hidden: true });
}));

/** The video of /:slug/:lang, or null after a 404 has been sent. */
async function findVideo(req: { params: Record<string, unknown> }, res: Parameters<typeof sendError>[0]) {
  const { slug, lang } = req.params as { slug: string; lang: string };
  const row = isLearnVideoLang(lang)
    ? await prisma.learnVideo.findUnique({
        where: { slug_lang: { slug, lang } }, select: { ...FILE_SELECT, durationSec: true, chapters: true, publishedAt: true },
      })
    : null;
  if (!row) sendError(res, 404, "not_found", `Video ${slug} (${lang}) not found`);
  return row ? { slug, lang, row } : null;
}

// PATCH /agent/learn-videos/:slug/:lang — any fields; hidden:false shows it
router.patch("/learn-videos/:slug/:lang", asyncHandler(async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const p = parseLearnVideo(body, "update");
  if ("error" in p) {
    sendError(res, 400, "invalid_body", p.error);
    return;
  }
  const found = await findVideo(req, res);
  if (!found) return;
  const { slug, lang, row } = found;
  const error = videoStateError({ ...row, chapters: row.chapters as unknown as Chapter[], ...p.data });
  const links = error ? { error } : await resolveLinks(body);
  if ("error" in links) {
    sendError(res, 400, "invalid_body", links.error);
    return;
  }
  await prisma.learnVideo.update({
    where: { id: row.id },
    data: {
      ...(p.data as Prisma.LearnVideoUncheckedUpdateInput),
      ...(p.data.hidden === false && !row.publishedAt ? { publishedAt: new Date() } : {}),
      ...(links.festivalId !== undefined ? { festivalId: links.festivalId } : {}),
      ...(links.playerIds ? { players: { set: links.playerIds } } : {}),
    },
    select: { id: true },
  });
  refresh(slug);
  const removed = FILES.flatMap((k) => (row[k] && p.data[k] !== undefined && p.data[k] !== row[k] ? [row[k]] : []));
  res.json({ slug, lang, removed });
}));

// DELETE /agent/learn-videos/:slug/:lang — for good
router.delete("/learn-videos/:slug/:lang", asyncHandler(async (req, res) => {
  const found = await findVideo(req, res);
  if (!found) return;
  const { slug, lang, row } = found;
  await prisma.learnVideo.delete({ where: { id: row.id }, select: { id: true } });
  refresh(slug);
  res.json({ slug, lang, removed: FILES.flatMap((k) => (row[k] ? [row[k]] : [])) });
}));

export default router;
```

In `agent/index.ts`: `import learnVideos from "./learnVideos";` and `router.use(learnVideos);` after `feedback`.

In `agentSecret.ts`, `adminOnly`, after the `/streams` line:

```ts
  if (method !== "GET" && /^\/learn-videos(\/|$)/.test(path)) return true;
```

In `agent/players.ts`, in the merge transaction after `marketOutcome.updateMany`:

```ts
    const videos = await tx.learnVideo.findMany({ where: { players: { some: { id: r.id } } }, select: { id: true } });
    for (const v of videos) await tx.learnVideo.update({ where: { id: v.id }, data: { players: { connect: { id: k.id } } }, select: { id: true } });
```

and add `TAG.learnVideos` to the `revalidateWeb([...])` call below it.

- [ ] **Step 5: Run everything** — `npm test && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** — `git add api/src && git commit -m "feat(api): управление видео в обучении"`

---

### Task 5: Compression and poster

**Files:**
- Create: `parser/src/newsroom/videoEncode.ts`
- Test: `parser/src/newsroom/videoEncode.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";
import { encodeArgs, parseProbe, posterArgs, renditionsFor } from "./videoEncode";

const probe = (w: number, h: number, over: { audio?: boolean; rotation?: number; duration?: string } = {}) => ({
  streams: [
    { codec_type: "video", width: w, height: h, ...(over.rotation ? { side_data_list: [{ rotation: over.rotation }] } : {}) },
    ...(over.audio === false ? [] : [{ codec_type: "audio" }]),
  ],
  format: { duration: over.duration ?? "600.4" },
});

describe("parseProbe", () => {
  it("size and whole seconds", () => expect(parseProbe(probe(2560, 1440))).toEqual({ width: 2560, height: 1440, durationSec: 600 }));
  it("takes a 2 % deviation from 16:9", () => expect(parseProbe(probe(1920, 1088)).height).toBe(1088));
  it.each([
    [probe(1080, 1920), /16:9/],
    [probe(1920, 1080, { rotation: -90 }), /16:9/],
    [probe(1440, 1080), /16:9/],
    [probe(854, 480), /720p/],
    [probe(1920, 1080, { audio: false }), /audio/],
    [probe(1920, 1080, { duration: "0.4" }), /duration/],
    [{ streams: [], format: {} }, /video/],
  ])("refuses a wrong file %#", (p, message) => expect(() => parseProbe(p)).toThrow(message));
});

describe("renditionsFor", () => {
  it("never enlarges the picture", () => {
    expect(renditionsFor(1440).map((r) => r.name)).toEqual(["1080", "720"]);
    expect(renditionsFor(1080).map((r) => r.name)).toEqual(["1080", "720"]);
    expect(renditionsFor(900).map((r) => r.name)).toEqual(["720"]);
    expect(renditionsFor(720).map((r) => r.name)).toEqual(["720"]);
  });
});

it("encodeArgs: the spec's bitrates, web-ready file", () => {
  const args = encodeArgs("/in.mov", "/out/1080.mp4", renditionsFor(1080)[0]).join(" ");
  for (const part of ["-crf 21", "-maxrate 5M", "scale=1920:1080", "format=yuv420p", "-fpsmax 60", "-b:a 128k", "-movflags +faststart"]) expect(args).toContain(part);
  expect(encodeArgs("/in.mov", "/o.mp4", renditionsFor(720)[0]).join(" ")).toContain("-crf 22 -maxrate 2500k");
});

it("posterArgs: a frame of a video, or a picture as is", () => {
  expect(posterArgs("/v.mp4", "/p.jpg", 12.5).slice(0, 5)).toEqual(["-y", "-ss", "12.5", "-i", "/v.mp4"]);
  expect(posterArgs("/a.png", "/p.jpg").slice(0, 3)).toEqual(["-y", "-i", "/a.png"]);
});
```

- [ ] **Step 2: Run it** — `cd parser && npx vitest run src/newsroom/videoEncode.test.ts`. Expected: FAIL, no module.

- [ ] **Step 3: Implement** `parser/src/newsroom/videoEncode.ts`:

```ts
// parser/src/newsroom/videoEncode.ts — a teaching video for the site with the Mac's ffmpeg: checks the source, makes
// the 1080p and 720p MP4s and the poster in one folder with manifest.json (videoUpload.ts uploads that folder).
import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";

const exec = promisify(execFile);

type Probe = {
  streams?: { codec_type?: string; width?: number; height?: number; side_data_list?: { rotation?: number }[] }[];
  format?: { duration?: string };
};
export type SourceInfo = { width: number; height: number; durationSec: number };
export type Rendition = { name: "1080" | "720"; width: number; height: number; crf: number; maxrate: string; bufsize: string };
/** Present keys only: `videos poster` alone (a new cover) leaves the video part out. */
export type Manifest = { durationSec?: number; width?: number; height?: number; files?: { "1080"?: string; "720"?: string }; poster?: string };

const RENDITIONS: readonly Rendition[] = [
  { name: "1080", width: 1920, height: 1080, crf: 21, maxrate: "5M", bufsize: "10M" },
  { name: "720", width: 1280, height: 720, crf: 22, maxrate: "2500k", bufsize: "5M" },
];

/** The renditions of a source `height` high; the picture is never enlarged. */
export const renditionsFor = (height: number) => RENDITIONS.filter((r) => r.height <= height);

/** ffprobe JSON → size and length; throws when the site cannot take the file. */
export function parseProbe(p: Probe): SourceInfo {
  const v = p.streams?.find((s) => s.codec_type === "video");
  if (!v?.width || !v.height) throw new Error("no video in the file");
  const turned = v.side_data_list?.some((d) => Math.abs(d.rotation ?? 0) % 180 === 90) ?? false;
  const [width, height] = turned ? [v.height, v.width] : [v.width, v.height];
  if (Math.abs(width / height / (16 / 9) - 1) > 0.02) throw new Error(`the video must be 16:9, got ${width}×${height}`);
  if (height < 720) throw new Error(`the video must be at least 720p, got ${width}×${height}`);
  if (!p.streams?.some((s) => s.codec_type === "audio")) throw new Error("no audio in the file");
  const durationSec = Math.round(Number(p.format?.duration));
  if (!(durationSec > 0)) throw new Error("cannot read the duration");
  return { width, height, durationSec };
}

export const encodeArgs = (src: string, out: string, r: Rendition): string[] => [
  "-y", "-i", src, "-map", "0:v:0", "-map", "0:a:0",
  "-vf", `scale=${r.width}:${r.height}:flags=lanczos,setsar=1,format=yuv420p`,
  "-c:v", "libx264", "-preset", "medium", "-crf", String(r.crf), "-maxrate", r.maxrate, "-bufsize", r.bufsize,
  // a key frame every 2 s: seeking to a chapter lands on it at once
  "-fpsmax", "60", "-force_key_frames", "expr:gte(t,n_forced*2)",
  "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-map_metadata", "-1", "-movflags", "+faststart", out,
];

export const posterArgs = (src: string, out: string, at?: number): string[] => [
  "-y", ...(at === undefined ? [] : ["-ss", String(at)]), "-i", src, "-frames:v", "1",
  "-vf", "scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720", "-q:v", "3", out,
];

const ffmpeg = (args: string[]) => exec("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { maxBuffer: 16 * 1024 * 1024 });

/** The CLI runs from parser/, so a relative path would point to the wrong place. */
export function absolutePath(name: string, p: string): string {
  if (!path.isAbsolute(p)) throw new Error(`${name} must be an absolute path (got ${p})`);
  return p;
}

export function readManifest(dir: string): Manifest {
  const file = path.join(dir, "manifest.json");
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Manifest) : {};
}
function writeManifest(dir: string, m: Manifest): Manifest {
  const all = { ...readManifest(dir), ...m };
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(all, null, 2));
  return all;
}

export async function encodeVideo(src: string, dir: string): Promise<Manifest> {
  const { stdout } = await exec("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", src]);
  const info = parseProbe(JSON.parse(stdout) as Probe);
  fs.mkdirSync(dir, { recursive: true });
  const renditions = renditionsFor(info.height);
  const files: Manifest["files"] = {};
  for (const r of renditions) {
    const out = path.join(dir, `${r.name}.mp4`);
    await ffmpeg(encodeArgs(src, out, r));
    files[r.name] = out;
  }
  // written last: an interrupted run leaves no manifest that points at half a file
  return writeManifest(dir, { durationSec: info.durationSec, width: renditions[0].width, height: renditions[0].height, files });
}

/** The cover from a frame of a video (`at` seconds) or from a picture. */
export async function makePoster(src: string, dir: string, at?: number): Promise<Manifest> {
  fs.mkdirSync(dir, { recursive: true });
  const poster = path.join(dir, "poster.jpg");
  await ffmpeg(posterArgs(src, poster, at));
  if (!fs.existsSync(poster)) throw new Error("no frame there: --at is past the end of the video");
  return writeManifest(dir, { poster });
}
```

- [ ] **Step 4: Run it** — same command. Expected: PASS. Then try the real ffmpeg:

```bash
S=/private/tmp/claude-501/s/247410727951/scratchpad
ffmpeg -y -loglevel error -f lavfi -i testsrc2=s=1920x1080:r=30:d=20 -f lavfi -i sine=d=20 -shortest $S/in.mp4
npx ts-node --transpile-only -e "const v=require('./src/newsroom/videoEncode');v.encodeVideo('$S/in.mp4','$S/enc').then(()=>v.makePoster('$S/in.mp4','$S/enc',5)).then(console.log)"
```

Expected: a manifest with `1080`, `720`, `poster`, `durationSec: 20`; `poster.jpg` is 1280×720.

- [ ] **Step 5: Commit** — `git add parser/src && git commit -m "feat(parser): сжатие видео и обложка для обучения"`

---

### Task 6: Upload and deletion in S3

**Files:**
- Create: `parser/src/newsroom/videoUpload.ts`
- Modify: `parser/src/lib/s3.ts`, `parser/package.json`
- Test: `parser/src/newsroom/videoUpload.test.ts`

- [ ] **Step 1: Add the dependency** — `cd parser && npm i @aws-sdk/lib-storage`. If npm reports a peer conflict, install the same version as `@aws-sdk/client-s3` in `package-lock.json`.

- [ ] **Step 2: Write the failing test**

```ts
import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { describe, expect, it, vi } from "vitest";
import { deleteVideoFiles, uploadVideoDir, videoKeyOf } from "./videoUpload";

const PUBLIC = "https://cdn.example";
function folder(manifest: Record<string, unknown> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "nr-video-"));
  for (const [n, body] of [["1080.mp4", "big"], ["poster.jpg", "pic"]]) writeFileSync(join(dir, n), body);
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({
    durationSec: 20, width: 1920, height: 1080, files: { "1080": join(dir, "1080.mp4") }, poster: join(dir, "poster.jpg"), ...manifest,
  }));
  return dir;
}

describe("uploadVideoDir", () => {
  it("names files by content and returns the API's fields", async () => {
    const put = vi.fn(async (_file: string, _key: string, _type: string) => {});
    const out = await uploadVideoDir(folder(), "final-table", "ru", { size: async () => null, put, publicUrl: `${PUBLIC}/` });
    expect(out).toEqual({
      durationSec: 20, width: 1920, height: 1080,
      url1080: expect.stringMatching(/^https:\/\/cdn\.example\/assets\/learn\/final-table\/ru\/[0-9a-f]{12}-1080\.mp4$/),
      url720: null,
      posterUrl: expect.stringMatching(/\/[0-9a-f]{12}-poster\.jpg$/),
    });
    expect(put.mock.calls.map((c) => c[2])).toEqual(["video/mp4", "image/jpeg"]);
  });
  it("skips a file that is already there with the same size", async () => {
    const put = vi.fn(async () => {});
    await uploadVideoDir(folder(), "a", "ru", { size: async () => 3, put, publicUrl: PUBLIC });
    expect(put).not.toHaveBeenCalled();
  });
  it("a folder with only a new cover returns only posterUrl", async () => {
    const dir = folder();
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ poster: join(dir, "poster.jpg") }));
    const out = await uploadVideoDir(dir, "a", "ru", { size: async () => null, put: async () => {}, publicUrl: PUBLIC });
    expect(Object.keys(out)).toEqual(["posterUrl"]);
  });
  it("refuses a bad slug, a bad language and an empty folder", async () => {
    const deps = { size: async () => null, put: async () => {}, publicUrl: PUBLIC };
    await expect(uploadVideoDir(folder(), "../x", "ru", deps)).rejects.toThrow(/slug/);
    await expect(uploadVideoDir(folder(), "a", "de", deps)).rejects.toThrow(/ru \| en/);
    await expect(uploadVideoDir(mkdtempSync(join(tmpdir(), "nr-video-")), "a", "ru", deps)).rejects.toThrow(/manifest/);
  });
});

describe("deleting", () => {
  it("only keys under assets/learn/ on our CDN", () => {
    expect(videoKeyOf(`${PUBLIC}/assets/learn/a/ru/1.mp4`, PUBLIC)).toBe("assets/learn/a/ru/1.mp4");
    for (const u of [`${PUBLIC}/assets/media/a.mp4`, "https://evil.com/assets/learn/a.mp4", `${PUBLIC}/assets/learn/../media/a.mp4`]) expect(videoKeyOf(u, PUBLIC)).toBeNull();
  });
  it("reports what could not be deleted instead of failing", async () => {
    const del = vi.fn(async (key: string) => { if (key.endsWith("2.mp4")) throw new Error("down"); });
    const u = (n: number) => `${PUBLIC}/assets/learn/a/ru/${n}.mp4`;
    expect(await deleteVideoFiles([u(1), u(2), "https://evil.com/x"], { del, publicUrl: PUBLIC })).toEqual({ deleted: [u(1)], failed: [u(2), "https://evil.com/x"] });
  });
});
```

- [ ] **Step 3: Run it** — `npx vitest run src/newsroom/videoUpload.test.ts`. Expected: FAIL, no module.

- [ ] **Step 4: Implement.** In `parser/src/lib/s3.ts` extend the imports and append:

```ts
import { createReadStream } from "fs";
import { S3Client, PutObjectCommand, HeadObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
```

```ts
/** Size of an object in bytes; null when there is none. */
export async function objectSize(key: string): Promise<number | null> {
  try {
    return (await s3.send(new HeadObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }))).ContentLength ?? null;
  } catch (e) {
    if ((e as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return null;
    throw e;
  }
}

/** Uploads a big file from disk in 8 MB parts, so it is never held in memory whole. */
export async function uploadFile(file: string, key: string, contentType: string): Promise<void> {
  await new Upload({
    client: s3,
    partSize: 8 * 1024 * 1024,
    queueSize: 3,
    params: {
      Bucket: process.env.S3_BUCKET!, Key: key, Body: createReadStream(file), ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
    },
  }).done();
}

export async function deleteObject(key: string): Promise<void> {
  await s3.send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET!, Key: key }));
}
```

`parser/src/newsroom/videoUpload.ts`:

```ts
// parser/src/newsroom/videoUpload.ts — the files of a teaching video in our bucket: assets/learn/<slug>/<lang>/<hash>-….
// The hash is the content's: the CDN keeps a file for 30 days, so a new version must get a new address.
import { createHash } from "crypto";
import fs from "fs";
import { readManifest } from "./videoEncode";

const PREFIX = "assets/learn/";
type UploadDeps = {
  size: (key: string) => Promise<number | null>;
  put: (file: string, key: string, contentType: string) => Promise<void>;
  publicUrl: string | undefined;
};
export type UploadedVideo = {
  durationSec?: number; width?: number; height?: number; url1080?: string | null; url720?: string | null; posterUrl?: string;
};

const baseOf = (publicUrl: string | undefined): string => {
  if (!publicUrl) throw new Error("S3_PUBLIC_URL is not set");
  return publicUrl.replace(/\/+$/, "");
};

async function fileHash(file: string): Promise<string> {
  const h = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) h.update(chunk as Buffer);
  return h.digest("hex").slice(0, 12);
}

/** Uploads what `videos encode` / `videos poster` left in `dir`; returns the fields for `videos add|update --json`. */
export async function uploadVideoDir(dir: string, slug: string, lang: string, deps: UploadDeps): Promise<UploadedVideo> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`slug must be lowercase latin words joined by - (got ${slug})`);
  if (lang !== "ru" && lang !== "en") throw new Error(`language: ru | en (got ${lang})`);
  const base = baseOf(deps.publicUrl);
  const m = readManifest(dir);
  if (!m.files && !m.poster) throw new Error(`no manifest.json with files in ${dir}: run videos encode first`);
  const send = async (file: string, suffix: string, type: string) => {
    const key = `${PREFIX}${slug}/${lang}/${await fileHash(file)}-${suffix}`;
    // an interrupted upload is simply repeated: finished files are found here
    if ((await deps.size(key)) !== fs.statSync(file).size) await deps.put(file, key, type);
    return `${base}/${key}`;
  };
  const out: UploadedVideo = {};
  if (m.files) {
    Object.assign(out, { durationSec: m.durationSec, width: m.width, height: m.height });
    out.url1080 = m.files["1080"] ? await send(m.files["1080"], "1080.mp4", "video/mp4") : null;
    out.url720 = m.files["720"] ? await send(m.files["720"], "720.mp4", "video/mp4") : null;
  }
  if (m.poster) out.posterUrl = await send(m.poster, "poster.jpg", "image/jpeg");
  return out;
}

/** The object key of a teaching-video file, or null: nothing else may be deleted from here. */
export function videoKeyOf(url: string, publicUrl: string | undefined): string | null {
  const base = baseOf(publicUrl);
  if (!url.startsWith(`${base}/${PREFIX}`) || url.includes("..")) return null;
  return url.slice(base.length + 1);
}

/** Deletes files the API no longer refers to. The row is already changed, so a failure is reported, not thrown. */
export async function deleteVideoFiles(urls: string[], deps: { del: (key: string) => Promise<void>; publicUrl: string | undefined }) {
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const url of urls) {
    const key = videoKeyOf(url, deps.publicUrl);
    try {
      if (!key) throw new Error("not ours");
      await deps.del(key);
      deleted.push(url);
    } catch {
      failed.push(url);
    }
  }
  return { deleted, failed };
}
```

- [ ] **Step 5: Run it** — `npx vitest run src/newsroom/videoUpload.test.ts src/lib && npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 6: Commit** — `git add parser && git commit -m "feat(parser): загрузка видео в S3 частями"`

---

### Task 7: CLI commands and `/video`

**Files:**
- Modify: `parser/src/newsroom/cli.ts`, `parser/src/newsroom/guard.ts`, `newsroom/guides/operator.md`, `CLAUDE.md`
- Create: `.claude/commands/video.md`
- Test: `parser/src/newsroom/cli.test.ts`, `parser/src/newsroom/guard.test.ts`

- [ ] **Step 1: Write the failing tests.** In `guard.test.ts` add `"videos encode", "videos poster", "videos upload", "videos add", "videos update", "videos show", "videos hide", "videos remove"` to the first `it.each` list. In `cli.test.ts` add at the top, beside `mediaMock`:

```ts
const s3Mock = vi.hoisted(() => ({ deleteObject: vi.fn(async (_key: string) => {}) }));
vi.mock("../lib/s3", async (importOriginal) => ({ ...(await importOriginal<typeof import("../lib/s3")>()), deleteObject: s3Mock.deleteObject }));
```

and at the end:

```ts
describe("videos", () => {
  const op = { operator: true };
  it("show and hide only flip `hidden`", async () => {
    const calls = stubFetch(() => ({ status: 200, body: { removed: [] } }));
    await run(["videos", "show", "final-table", "ru"], op);
    await run(["videos", "hide", "final-table", "ru"], op);
    expect(calls.map((c) => [c.method, c.url, c.body])).toEqual([
      ["PATCH", "http://api/agent/learn-videos/final-table/ru", { hidden: false }],
      ["PATCH", "http://api/agent/learn-videos/final-table/ru", { hidden: true }],
    ]);
  });
  it("remove needs --yes, then deletes the files the API returned", async () => {
    vi.stubEnv("S3_PUBLIC_URL", "https://cdn");
    const file = "https://cdn/assets/learn/a/ru/1.mp4";
    const calls = stubFetch(() => ({ status: 200, body: { slug: "a", lang: "ru", removed: [file] } }));
    await expect(run(["videos", "remove", "a", "ru"], op)).rejects.toThrow(/--yes/);
    expect(calls).toHaveLength(0);
    expect(await run(["videos", "remove", "a", "ru", "--yes"], op)).toEqual({ slug: "a", lang: "ru", deleted: [file], failed: [] });
    expect(s3Mock.deleteObject).toHaveBeenCalledWith("assets/learn/a/ru/1.mp4");
  });
  it("encode refuses a relative path", async () => {
    await expect(run(["videos", "encode", "a.mp4", "--out", "/tmp/x"], op)).rejects.toThrow(/absolute/);
  });
});
```

- [ ] **Step 2: Run them** — `cd parser && npx vitest run src/newsroom/cli.test.ts src/newsroom/guard.test.ts`. Expected: FAIL.

- [ ] **Step 3: Implement.** In `guard.ts`, `OPERATOR_COMMANDS`:

```ts
  "videos encode", "videos poster", "videos upload", "videos add", "videos update", "videos show", "videos hide", "videos remove",
```

In `cli.ts` change the s3 import to `import { deleteObject, objectSize, uploadBuffer, uploadFile } from "../lib/s3";` and add:

```ts
import { absolutePath, encodeVideo, makePoster } from "./videoEncode";
import { deleteVideoFiles, uploadVideoDir } from "./videoUpload";
```

In `HELP`, after `streams remove`:

```text
videos list   (teaching videos of /learn/videos, hidden ones too)
videos encode <file> --out DIR   (operator: parser/bin/nr-admin; 16:9, ≥720p, with audio → 1080p and 720p MP4 + manifest.json in DIR; absolute paths; run it in the background)
videos poster <video|image> --out DIR [--at SEC]   (operator: parser/bin/nr-admin; 1280×720 cover from a frame or a picture)
videos upload <slug> <ru|en> --dir DIR   (operator: parser/bin/nr-admin; DIR → S3; returns the file fields for add/update; safe to repeat)
videos add --json '{slug, lang, kind:"TOURNAMENT"|"DEEP_RUN"|"HAND"|"THEORY", title, description, url1080, url720, posterUrl, durationSec, width, height, chapters?:[{t,title}], links?:["/learn/…"], playerSlugs?, festivalSlug?}' | --json-file PATH   (operator: parser/bin/nr-admin; created hidden)
videos update <slug> <ru|en> --json '{…}' | --json-file PATH   (operator: parser/bin/nr-admin; lists are replaced whole; replaced files are deleted)
videos show <slug> <ru|en>   (operator: parser/bin/nr-admin)
videos hide <slug> <ru|en>   (operator: parser/bin/nr-admin; the file stays reachable by its direct link)
videos remove <slug> <ru|en> --yes   (operator: parser/bin/nr-admin; deletes the row and its files for good)
```

In `dispatch`, after `case "streams remove"`:

```ts
    case "videos list": return api().get("/agent/learn-videos");
    case "videos encode": return encodeVideo(absolutePath("<file>", needPos(positional, 0, "<file>")), absolutePath("--out", need(flags, "out")));
    case "videos poster": {
      const at = flags.at === undefined ? undefined : Number(flags.at);
      if (at !== undefined && !(at >= 0)) throw new Error("--at must be seconds, e.g. --at 754");
      return makePoster(absolutePath("<file>", needPos(positional, 0, "<file>")), absolutePath("--out", need(flags, "out")), at);
    }
    case "videos upload":
      return uploadVideoDir(absolutePath("--dir", need(flags, "dir")), needPos(positional, 0, "<slug>"), needPos(positional, 1, "<ru|en>"), {
        size: objectSize, put: uploadFile, publicUrl: process.env.S3_PUBLIC_URL,
      });
    case "videos add": return api().post("/agent/learn-videos", readJsonInput(flags));
    case "videos update":
    case "videos show":
    case "videos hide":
    case "videos remove": {
      const route = `/agent/learn-videos/${enc(needPos(positional, 0, "<slug>"))}/${enc(needPos(positional, 1, "<ru|en>"))}`;
      if (cmd === "videos remove" && flags.yes !== true) throw new Error("videos remove deletes the video and its files for good: add --yes");
      const { removed, ...rest } = await (cmd === "videos remove"
        ? api().del<{ removed: string[] }>(route)
        : api().patch<{ removed: string[] }>(route, cmd === "videos update" ? readJsonInput(flags) : { hidden: cmd === "videos hide" }));
      return { ...rest, ...(await deleteVideoFiles(removed, { del: deleteObject, publicUrl: process.env.S3_PUBLIC_URL })) };
    }
```

- [ ] **Step 4: Write** `.claude/commands/video.md`:

```markdown
---
description: Manage teaching videos on /learn/videos — add a file (compress, cover, texts, chapters, publish), update, hide, remove for good, list.
argument-hint: "add <file> [турнир|дипран|раздача|теория] [ru|en] | update <slug> <ru|en> <what> | hide <slug> <ru|en> | remove <slug> <ru|en> | list"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md` и следуй ему (прод или локально — там же). Пути к файлам — только полные.

Типы: `турнир` → `TOURNAMENT`, `дипран` → `DEEP_RUN`, `раздача` → `HAND`, `теория` → `THEORY`. Ролик виден только на версии сайта на своём языке; RU и EN одного разбора получают один и тот же slug.

## add <файл> [тип] [ru|en]
1. `NR videos list` — такой ролик на этом языке уже есть → предложи `update`. Есть на другом языке → возьми его slug, тип, игроков, серию и ссылки.
2. Рабочая папка: `<scratchpad>/video-<slug>`. Slug — латиницей, по сути ролика (`wsop-paradise-100k-final-table`).
3. В фоне: `NRA videos encode <файл> --out <папка>`. Отказ (не 16:9, ниже 720p, нет звука) — скажи владельцу причину и остановись.
4. Пока идёт сжатие, изучи ролик: кадры через ffmpeg раз в 30–60 секунд, а также сценарий или субтитры рядом с файлом, если есть. Факты — только из ролика и нашей базы.
5. Предложи владельцу одним сообщением: 3 кадра для обложки (или его картинка), тип и язык, если не указаны, название, описание (2–4 предложения), главы (`секунды — название`, первая с 0), игроков (`NR players index`), серию (`NR festivals list`) и 2–5 ссылок на обучение. Ссылку проверь по файлам: статья — `web/src/content/learn/strategy/list.ts`, правила — `web/src/content/learn/registry.ts`, термин — `web/src/content/learn/glossary-*.ts`. Только путь страницы, без `#`, `?` и `/` в конце: другое API не примет.
6. После ответа: `NRA videos poster <файл или картинка> --out <папка> [--at <секунды>]`, затем в фоне `NRA videos upload <slug> <ru|en> --dir <папка>`. Оборвалась — повтори ту же команду: готовые файлы пропускаются.
7. Собери JSON из ответа `upload` и текстов, запиши в `<папка>/video.json`: `NRA videos add --json-file <папка>/video.json`. Ролик создан скрытым.
8. Покажи обложку, тексты, главы и ссылку на файл 720p. Опубликовать? Только после «да»: `NRA videos show <slug> <ru|en>`.
9. Открой `https://poker-loop.com/<ru|en>/learn/videos/<slug>` в Chrome: плеер запускается, глава перематывает. Отчёт по operator.md со ссылкой; рабочую папку удали.

## update <slug> <ru|en> <что>
Тексты, главы, ссылки, игроки, серия → `NRA videos update <slug> <ru|en> --json '{…}'`. Списки (`chapters`, `links`, `playerSlugs`) заменяются целиком: возьми текущие из `NR videos list`. Новая обложка → `videos poster` и `videos upload` в пустую папку, затем `update` с `posterUrl`. Новый файл → шаги 3–6, затем `update` со всеми полями из ответа `upload`; главы проверь заново. Старые файлы команда удаляет сама.

## hide <slug> <ru|en>
`NRA videos hide <slug> <ru|en>`. Вернуть — `NRA videos show`. Скажи владельцу: по прямой ссылке файл ещё открывается; при претензии правообладателя нужен `remove`.

## remove <slug> <ru|en>
Покажи ролик из `NR videos list` и спроси подтверждение: он удаляется навсегда вместе с файлами. Затем `NRA videos remove <slug> <ru|en> --yes`. Есть `failed` — назови эти адреса, их нужно удалить вручную. Напомни очистить кеш CDN в панели novps: копия может жить там до 30 дней.

## list
`NR videos list` → таблица: тип · язык · название · длина · виден или скрыт · дата.
```

- [ ] **Step 5: Update the docs.** `newsroom/guides/operator.md`: add `/video` to the command list in «Кому», and `видео обучения (\`videos …\`, кроме \`videos list\`)` to the list of operator actions. `CLAUDE.md`: add `/video` after `/stream` in the commands line.

- [ ] **Step 6: Run everything** — `npm test && npx tsc --noEmit`. Expected: PASS, including `rules-lint.test.ts`.
- [ ] **Step 7: Commit** — `git add parser .claude/commands/video.md newsroom/guides/operator.md CLAUDE.md && git commit -m "feat(newsroom): команда /video"`

---

### Task 8: Mockups in Doop — owner's approval

- [ ] **Step 1:** `get_guide({ topic: "doop-instructions" })`, then open the canvas «PokerLife — Redesign» and read its components, tokens and guidelines.
- [ ] **Step 2:** draw six frames with the real layout (1280 with NavBar, SiteFooter and gutters; 390 with MobileHeader and TabBar): the list, the video page, the «Видео» block on `/learn`. Use the texts from Task 9. Show the player before start, the active chapter and the quality switch.
- [ ] **Step 3:** screenshot each frame, fix what looks wrong, send the owner the links.
- [ ] **Step 4: STOP until the owner approves.** In Tasks 10–12 the structure, props and behaviour are fixed; Tailwind classes follow the approved frames.

---

### Task 9: Web data layer

**Files:**
- Create: `web/src/entities/learn-video/{index.ts,api/queries.ts,lib/video.ts,lib/json-ld.ts}`, `web/src/lib/learn/link-title.ts`
- Modify: `web/src/lib/cache-tags.ts`, `web/messages/ru.json`, `web/messages/en.json`
- Test: `web/src/entities/learn-video/lib/video.test.ts`, `web/src/entities/learn-video/api/queries.test.ts`, `web/src/lib/learn/link-title.test.ts`

- [ ] **Step 1: Write the failing tests.** `lib/video.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import type { LearnVideoDetail } from "@/types/api";
import { activeChapter, formatDuration, kindsOf, parseStart, qualities, startQuality } from "./video";
import { learnVideoLd } from "./json-ld";

const v: LearnVideoDetail = {
  slug: "ft", lang: "ru", langs: ["ru"], kind: "THEORY", title: "Финалка", description: "Текст", posterUrl: "https://cdn/p.jpg", durationSec: 3725,
  publishedAt: "2026-12-23T10:00:00.000Z", updatedAt: "2026-12-23T10:00:00.000Z", url1080: "https://cdn/1080.mp4", url720: "https://cdn/720.mp4",
  width: 1920, height: 1080, chapters: [{ t: 0, title: "Начало" }, { t: 60, title: "Баббл" }], links: [], festival: null, players: [], related: [],
};

it("formatDuration", () => expect([5, 65, 3725].map(formatDuration)).toEqual(["0:05", "1:05", "1:02:05"]));

describe("quality", () => {
  it("lists what exists, best first", () => {
    expect(qualities(v)).toEqual([{ name: "1080", url: v.url1080 }, { name: "720", url: v.url720 }]);
    expect(qualities({ url1080: null, url720: "u" })).toEqual([{ name: "720", url: "u" }]);
  });
  it("720p on a phone, the best on a desktop, the only one anywhere", () => {
    expect(startQuality(qualities(v), true)).toBe("1080");
    expect(startQuality(qualities(v), false)).toBe("720");
    expect(startQuality([{ name: "1080", url: "u" }], false)).toBe("1080");
  });
});

it("parseStart: whole seconds inside the video, else null", () => {
  expect(parseStart("?t=90", 100)).toBe(90);
  for (const s of ["", "?t=", "?t=-5", "?t=1.5", "?t=100", "?t=abc"]) expect(parseStart(s, 100)).toBeNull();
});

it("activeChapter", () => {
  expect([0, 59.9, 60, 3000].map((t) => activeChapter(v.chapters, t))).toEqual([0, 0, 1, 1]);
  expect(activeChapter([{ t: 10, title: "x" }], 5)).toBe(-1);
});

it("kindsOf: only kinds that have videos, in the fixed order", () => {
  expect(kindsOf([{ kind: "THEORY" }, { kind: "TOURNAMENT" }, { kind: "THEORY" }])).toEqual([{ kind: "TOURNAMENT", n: 1 }, { kind: "THEORY", n: 2 }]);
});

it("learnVideoLd: a VideoObject with chapters as clips", () => {
  const ld = learnVideoLd(v, "ru");
  expect(ld).toMatchObject({ "@type": "VideoObject", duration: "PT1H2M5S", contentUrl: v.url1080, uploadDate: v.publishedAt, thumbnailUrl: [v.posterUrl] });
  expect(ld.hasPart).toMatchObject([{ startOffset: 0, endOffset: 60 }, { startOffset: 60, endOffset: 3725 }]);
  expect(ld.hasPart![1].url).toMatch(/\/ru\/learn\/videos\/ft\?t=60$/);
});
```

`api/queries.test.ts`:

```ts
import { afterEach, expect, it, vi } from "vitest";
import { fetchLearnVideo, fetchLearnVideos } from "./queries";

const mock = (status: number, body: unknown) => {
  const fn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
};
afterEach(() => vi.unstubAllGlobals());

it("the list carries the language, the limit and the cache tag", async () => {
  const f = mock(200, []);
  await fetchLearnVideos("ru", { limit: 3, ttl: 3600 });
  expect(f.mock.calls[0][0]).toMatch(/\/learn\/videos\?lang=ru&limit=3$/);
  expect(f.mock.calls[0][1]).toMatchObject({ next: { revalidate: 3600, tags: ["learn-videos"] } });
});

it("one video: found, only in another language, nowhere, API down", async () => {
  const f = mock(200, { slug: "a" });
  expect(await fetchLearnVideo("a", "en")).toEqual({ video: { slug: "a" } });
  expect(f.mock.calls[0][1]).toMatchObject({ next: { tags: ["learn-videos", "learn-video:a"] } });
  mock(404, { error: "other_language", message: "", details: { langs: ["ru"] } });
  expect(await fetchLearnVideo("a", "en")).toEqual({ langs: ["ru"] });
  mock(404, { error: "not_found", message: "" });
  expect(await fetchLearnVideo("a", "en")).toBeNull();
  mock(502, {});
  await expect(fetchLearnVideo("a", "en")).rejects.toThrow(/502/);
});
```

`web/src/lib/learn/link-title.test.ts`:

```ts
import { expect, it } from "vitest";
import { GLOSSARY } from "@/content/learn/glossary";
import { loadPage } from "@/content/learn/registry";
import { loadStrategy } from "@/content/learn/strategy/registry";
import { learnLinks } from "./link-title";

it("titles articles, rules, terms and tools; drops what does not exist", async () => {
  const term = GLOSSARY[0];
  const links = await learnLinks("ru", ["/learn/strategy/positions", "/learn/omaha", `/learn/glossary/${term.slug}`, "/learn/tools/icm", "/learn/nope", "/learn/strategy/nope"], (tool) => `T:${tool}`);
  expect(links).toEqual([
    { href: "/learn/strategy/positions", title: (await loadStrategy("ru", "positions"))!.title },
    { href: "/learn/omaha", title: (await loadPage("ru", "omaha"))!.title },
    { href: `/learn/glossary/${term.slug}`, title: term.ru },
    { href: "/learn/tools/icm", title: "T:icm" },
  ]);
});
```

- [ ] **Step 2: Run them** — `cd web && npx vitest run src/entities/learn-video src/lib/learn/link-title.test.ts`. Expected: FAIL, no modules.

- [ ] **Step 3: Implement.** In `cache-tags.ts`, `TAG`: `learnVideos: "learn-videos",`; mention `learn-videos` and `learn-video:<slug>` in its comment.

`web/src/entities/learn-video/lib/video.ts`:

```ts
import type { LearnVideoChapter, LearnVideoDetail, LearnVideoKind } from "@/types/api";

export type Quality = { name: "1080" | "720"; url: string };
export const KINDS = ["TOURNAMENT", "DEEP_RUN", "HAND", "THEORY"] as const satisfies readonly LearnVideoKind[];

/** Kinds that have videos, with their counts. */
export const kindsOf = (videos: readonly { kind: LearnVideoKind }[]) =>
  KINDS.map((kind) => ({ kind, n: videos.filter((v) => v.kind === kind).length })).filter((k) => k.n > 0);

/** "1:05", "1:02:05". */
export function formatDuration(sec: number): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const [h, m, s] = [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60];
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export const qualities = (v: Pick<LearnVideoDetail, "url1080" | "url720">): Quality[] => [
  ...(v.url1080 ? [{ name: "1080" as const, url: v.url1080 }] : []),
  ...(v.url720 ? [{ name: "720" as const, url: v.url720 }] : []),
];

/** Phones start with the lighter file. */
export const startQuality = (list: readonly Quality[], desktop: boolean): Quality["name"] => (desktop ? list[0] : list[list.length - 1]).name;

/** `?t=<seconds>` of the page URL; null when absent or outside the video. */
export function parseStart(search: string, durationSec: number): number | null {
  const raw = new URLSearchParams(search).get("t") ?? "";
  return /^\d+$/.test(raw) && Number(raw) < durationSec ? Number(raw) : null;
}

/** Index of the chapter at `time`; -1 before the first one. */
export const activeChapter = (chapters: readonly LearnVideoChapter[], time: number): number => chapters.findLastIndex((c) => c.t <= time);
```

`web/src/entities/learn-video/lib/json-ld.ts`:

```ts
import { absoluteUrl, metaDescription, type Locale } from "@/lib/seo";
import type { LearnVideoDetail } from "@/types/api";

const isoDuration = (sec: number) => {
  const [h, m, s] = [Math.floor(sec / 3600), Math.floor((sec % 3600) / 60), sec % 60];
  return `PT${h ? `${h}H` : ""}${m ? `${m}M` : ""}${s || sec < 60 ? `${s}S` : ""}`;
};

/** schema.org VideoObject; the chapters are Clips («key moments» in Google). */
export function learnVideoLd(v: LearnVideoDetail, locale: Locale) {
  const url = absoluteUrl(`/learn/videos/${v.slug}`, locale);
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    name: v.title,
    description: metaDescription(v.description, 300),
    thumbnailUrl: [v.posterUrl],
    uploadDate: v.publishedAt,
    duration: isoDuration(v.durationSec),
    contentUrl: v.url1080 ?? v.url720,
    inLanguage: v.lang,
    url,
    ...(v.chapters.length
      ? {
          hasPart: v.chapters.map((c, i) => ({
            "@type": "Clip", name: c.title, startOffset: c.t, endOffset: v.chapters[i + 1]?.t ?? v.durationSec, url: `${url}?t=${c.t}`,
          })),
        }
      : {}),
  };
}
```

`web/src/entities/learn-video/api/queries.ts`:

```ts
import { queryOptions } from "@tanstack/react-query";
import { ApiError, apiFetchWithError } from "@/lib/api";
import { TAG } from "@/lib/cache-tags";
import type { LearnVideoCard, LearnVideoDetail, LearnVideoLang } from "@/types/api";

const HOUR = 3600;

/** Visible videos of a language, newest first. `ttl` (server only): seconds in Next's data cache. */
export const fetchLearnVideos = (lang: LearnVideoLang, { limit, ttl }: { limit?: number; ttl?: number } = {}) =>
  apiFetchWithError<LearnVideoCard[]>(
    `/learn/videos?lang=${lang}${limit ? `&limit=${limit}` : ""}`,
    undefined,
    ttl === undefined ? undefined : { next: { revalidate: ttl, tags: [TAG.learnVideos] } },
  );

/** One video; `{ langs }` when it exists only in another language; null when nowhere. API down throws. */
export async function fetchLearnVideo(slug: string, lang: LearnVideoLang): Promise<{ video: LearnVideoDetail } | { langs: LearnVideoLang[] } | null> {
  try {
    const video = await apiFetchWithError<LearnVideoDetail>(`/learn/videos/${encodeURIComponent(slug)}?lang=${lang}`, undefined, {
      // the list's tag too: «related» changes with every new video
      next: { revalidate: HOUR, tags: [TAG.learnVideos, `learn-video:${slug}`] },
    });
    return { video };
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 404) throw e;
    return e.code === "other_language" ? { langs: (e.details?.langs ?? []) as LearnVideoLang[] } : null;
  }
}

/** Whether the language has any video: the menu shows «Видео» only then. */
export const hasLearnVideosQuery = (lang: LearnVideoLang) =>
  queryOptions({
    queryKey: ["learn-videos", "any", lang],
    queryFn: async () => (await fetchLearnVideos(lang, { limit: 1 })).length > 0,
    staleTime: HOUR * 1000,
  });
```

`web/src/lib/learn/link-title.ts`:

```ts
// web/src/lib/learn/link-title.ts — titles of «/learn/…» links stored with a video. A path without a page is dropped, so a
// renamed article never leaves a dead link.
import { glossaryTerm } from "@/content/learn/glossary";
import { loadPage } from "@/content/learn/registry";
import { loadStrategy } from "@/content/learn/strategy/registry";
import type { Locale } from "@/lib/seo";
import { TOOLS, TOOL_PATH, type Tool } from "./tools/term-tools";

async function titleOf(locale: Locale, href: string, toolName: (t: Tool) => string): Promise<string | undefined> {
  const tool = TOOLS.find((t) => TOOL_PATH[t] === href);
  if (tool) return toolName(tool);
  const [, , section, slug] = href.split("/");
  if (section === "strategy" && slug) return (await loadStrategy(locale, slug))?.title;
  if (section === "glossary" && slug) return glossaryTerm(slug)?.[locale];
  return section && !slug ? (await loadPage(locale, section))?.title : undefined;
}

export async function learnLinks(locale: Locale, hrefs: readonly string[], toolName: (t: Tool) => string) {
  const titles = await Promise.all(hrefs.map((h) => titleOf(locale, h, toolName)));
  return hrefs.flatMap((href, i) => (titles[i] ? [{ href, title: titles[i] }] : []));
}
```

`web/src/entities/learn-video/index.ts` (Tasks 10 and 11 add the UI exports):

```ts
// web/src/entities/learn-video/index.ts — our teaching videos (/learn/videos). Import from "@/entities/learn-video" only.
export { fetchLearnVideo, fetchLearnVideos, hasLearnVideosQuery } from "./api/queries";
export { KINDS, activeChapter, formatDuration, kindsOf, parseStart, qualities, startQuality, type Quality } from "./lib/video";
export { learnVideoLd } from "./lib/json-ld";
```

- [ ] **Step 4: Add the messages.** `ru.json`: in `nav` `"learnVideos": "Видео", "learnVideosHint": "Разборы турниров и раздач"`; a top-level block:

```json
"learnVideos": {
  "title": "Видео",
  "h1": "Видеоразборы",
  "lead": "Разборы турниров, дипранов и раздач, ролики по теории. Смотрите целиком или сразу переходите к нужной главе.",
  "seoTitle": "Видео по покеру: разборы турниров и раздач",
  "seoDescription": "Обучающие видео по покеру: разборы финальных столов, дипранов и отдельных раздач, ролики по теории.",
  "all": "Все",
  "allVideos": "Все видео",
  "kind": { "TOURNAMENT": "Разборы турниров", "DEEP_RUN": "Дипраны", "HAND": "Раздачи", "THEORY": "Теория" },
  "chapters": "Главы",
  "players": "Игроки",
  "festival": "Серия",
  "links": "По теме",
  "related": "Похожие видео",
  "quality": "Качество",
  "error": "Не удалось загрузить видео",
  "retry": "Повторить"
}
```

`en.json`: `"learnVideos": "Videos", "learnVideosHint": "Tournament and hand reviews"` and:

```json
"learnVideos": {
  "title": "Videos",
  "h1": "Video reviews",
  "lead": "Tournament, deep run and hand reviews, plus theory. Watch the whole video or jump straight to a chapter.",
  "seoTitle": "Poker videos: tournament and hand reviews",
  "seoDescription": "Poker training videos: final tables, deep runs and single hands reviewed, plus poker theory.",
  "all": "All",
  "allVideos": "All videos",
  "kind": { "TOURNAMENT": "Tournament reviews", "DEEP_RUN": "Deep runs", "HAND": "Hands", "THEORY": "Theory" },
  "chapters": "Chapters",
  "players": "Players",
  "festival": "Series",
  "links": "Related lessons",
  "related": "More videos",
  "quality": "Quality",
  "error": "The video failed to load",
  "retry": "Try again"
}
```

- [ ] **Step 5: Run it** — `npm test && npx tsc --noEmit && npm run lint`. Expected: PASS.
- [ ] **Step 6: Commit** — `git add web && git commit -m "feat(web): данные видео в обучении"`

---

### Task 10: List page, menu and `/learn` block

**Files:**
- Create: `web/src/entities/learn-video/ui/video-card.tsx`, `web/src/app/[locale]/learn/videos/page.tsx`, `web/src/app/[locale]/learn/videos/kind-filter.tsx`, `web/src/components/use-learn-nav.ts`
- Modify: `web/src/entities/learn-video/index.ts`, `web/src/components/learn-nav.ts`, `header-nav.tsx`, `mobile-menu-learn.tsx`, `web/src/app/[locale]/learn/page.tsx`
- Test: `web/src/components/learn-nav.test.ts`

- [ ] **Step 1: Write the failing test** — replace `learn-nav.test.ts` with:

```ts
import { describe, expect, it } from "vitest";
import { STRATEGY_SLUGS } from "@/content/learn/strategy/list";
import { learnNav } from "./learn-nav";

const keys = (hasVideos: boolean) => learnNav(hasVideos).map((i) => i.key);
const strategy = STRATEGY_SLUGS.length ? ["learnStrategy"] : [];

describe("learnNav", () => {
  it("«Стратегия» only once there is an article (the hub 404s before)", () => expect(keys(false)).toEqual(["learnBasics", ...strategy, "learnTools"]));
  it("«Видео» only when the language has a video", () => expect(keys(true)).toEqual(["learnBasics", ...strategy, "learnVideos", "learnTools"]));
});
```

Run: `cd web && npx vitest run src/components/learn-nav.test.ts`. Expected: FAIL, `learnNav` is not a function.

- [ ] **Step 2: The menu.** In `learn-nav.ts` import `CirclePlay`, extend the key type with `"learnVideos"` and replace the constant:

```ts
/** «Обучение» in the header dropdown (desktop) and the expandable row of the mobile menu (Doop 2H0lrkYzPD, u8tUxbrbed). */
export const learnNav = (hasVideos: boolean): readonly LearnNavItem[] => [
  { key: "learnBasics", href: "/learn", icon: BookOpenText },
  // the hub 404s while there are no articles, so the item waits for the first one
  ...(STRATEGY_SLUGS.length > 0 ? [{ key: "learnStrategy" as const, href: "/learn/strategy", icon: Lightbulb }] : []),
  ...(hasVideos ? [{ key: "learnVideos" as const, href: "/learn/videos", icon: CirclePlay }] : []),
  {
    key: "learnTools",
    href: "/learn#tools",
    icon: Calculator,
    tools: TOOLS.map((tool) => ({ tool, href: TOOL_PATH[tool] })),
  },
];
```

`web/src/components/use-learn-nav.ts`:

```ts
"use client";

import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { hasLearnVideosQuery } from "@/entities/learn-video";
import { learnNav } from "@/components/learn-nav";
import type { Locale } from "@/lib/seo";

/** The «Обучение» menu; without an answer from the API it simply has no «Видео». */
export const useLearnNav = () => {
  const { data } = useQuery(hasLearnVideosQuery(useLocale() as Locale));
  return learnNav(data ?? false);
};
```

In `LearnPanel` and `MobileMenuLearn` add `const items = useLearnNav();` and map over `items` instead of `LEARN_NAV`; fix the imports (`scrollIfSameHash` stays). In `HeaderNav` call `useLearnNav();` once at the top with the comment `// loads the answer before the dropdown opens, so its rows don't jump`.

- [ ] **Step 3: The card**, `entities/learn-video/ui/video-card.tsx`:

```tsx
import { useFormatter, useTranslations } from "next-intl";
import { RemoteImage } from "@/components/ui/remote-image";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { LearnVideoCard } from "@/types/api";
import { formatDuration } from "../lib/video";

type VideoCardProps = { video: LearnVideoCard };

/** A teaching video on the list, on /learn and under «Похожие видео». */
export const VideoCard = ({ video }: VideoCardProps) => {
  const t = useTranslations("learnVideos");
  const format = useFormatter();
  return (
    <Link
      href={`/learn/videos/${video.slug}`}
      className={cn("group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-brand/55", FOCUS_RING)}
    >
      <span className="relative block aspect-video bg-surface-2">
        <RemoteImage src={video.posterUrl} alt="" fill sizes="(max-width: 768px) 100vw, 400px" className="object-cover" />
        <span className="num absolute right-2 bottom-2 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">{formatDuration(video.durationSec)}</span>
      </span>
      <span className="flex flex-1 flex-col gap-2 p-4">
        <span className="eyebrow">{t(`kind.${video.kind}`)}</span>
        <b className="font-display text-base leading-[1.25] md:text-lg">{video.title}</b>
        <span className="mt-auto text-[12.5px] text-muted-foreground">{formatDate(format, video.publishedAt)}</span>
      </span>
    </Link>
  );
};
```

Export it from `index.ts`: `export { VideoCard } from "./ui/video-card";`.

- [ ] **Step 4: The filter**, `learn/videos/kind-filter.tsx` (the approach of `strategy/level-filter.tsx`):

```tsx
"use client";
// Kind filter of the video list: ?kind=HAND hides the other cards via data-kind. Without JS every card is visible.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Chip } from "@/components/ui/chip";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { LearnVideoKind } from "@/types/api";

type KindFilterProps = { kinds: { kind: LearnVideoKind; n: number }[]; total: number };

export const KindFilter = ({ kinds, total }: KindFilterProps) => {
  const t = useTranslations("learnVideos");
  const raw = useSearchParams().get("kind");
  // whitelist: the value goes into a CSS selector below
  const active = kinds.find((k) => k.kind === raw)?.kind ?? null;
  const router = useRouter();
  const pathname = usePathname();
  const chip = (kind: LearnVideoKind | null, label: string, n: number) => (
    <Chip
      key={kind ?? "all"}
      active={active === kind}
      onClick={() => router.replace(kind ? `${pathname}?kind=${kind}` : pathname, { scroll: false })}
      className="h-9 px-4 text-sm font-semibold"
    >
      {label}
      <span className="rounded-full bg-surface-2 px-1.5 text-[11px] text-muted-foreground">{n}</span>
    </Chip>
  );
  return (
    <>
      <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {chip(null, t("all"), total)}
        {kinds.map((k) => chip(k.kind, t(`kind.${k.kind}`), k.n))}
      </div>
      {active && <style>{`[data-kind]:not([data-kind="${active}"]){display:none}`}</style>}
    </>
  );
};
```

- [ ] **Step 5: The page**, `learn/videos/page.tsx`:

```tsx
// /learn/videos — our teaching videos in the page's language, with a client-side filter by kind.
import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { JsonLd } from "@/components/seo/json-ld";
import { VideoCard, fetchLearnVideos, kindsOf } from "@/entities/learn-video";
import { Link, redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { learnBreadcrumb, learnItemList } from "@/lib/learn/json-ld";
import { pageMetadata } from "@/lib/page-metadata";
import { alternates, type Locale } from "@/lib/seo";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { KindFilter } from "./kind-filter";

type Props = { params: Promise<{ locale: string }> };
const PATH = "/learn/videos";
const TTL = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const locale = (await params).locale as Locale;
  // per request: an image is built before the API of the same release is up; the API answers are data-cached
  await connection();
  const t = await getTranslations({ locale, namespace: "learnVideos" });
  const lists = await Promise.all(routing.locales.map((l) => fetchLearnVideos(l, { limit: 1, ttl: TTL }).catch(() => [])));
  const available = routing.locales.filter((_, i) => lists[i].length > 0);
  return {
    ...pageMetadata({ locale, path: PATH, title: t("seoTitle"), description: t("seoDescription") }),
    // a language without videos redirects, so it is not an alternate
    alternates: alternates(PATH, locale, available.length ? available : [locale]),
  };
}

export default async function LearnVideosPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);
  await connection();
  const videos = await fetchLearnVideos(locale, { ttl: TTL });
  if (videos.length === 0) redirect({ href: "/learn", locale });
  const [t, tl, tNav] = await Promise.all([
    getTranslations({ locale, namespace: "learnVideos" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
  ]);
  return (
    <div className={cn(PAGE, "pb-20")}>
      <JsonLd
        data={[
          learnBreadcrumb(locale, tNav("home"), [[tl("title"), "/learn"], [t("title"), PATH]]),
          learnItemList(locale, t("h1"), videos.map((v) => ({ name: v.title, path: `${PATH}/${v.slug}` }))),
        ]}
      />
      <nav aria-label={tl("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">{tl("title")}</Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <span className="text-ink">{t("title")}</span>
      </nav>
      <h1 className="mt-5 text-[30px] leading-[1.08] md:mt-6 md:text-[52px] md:leading-[1.04]">{t("h1")}</h1>
      <p className="mt-4 max-w-[640px] text-[15px] leading-[1.6] text-muted-foreground md:text-[17px]">{t("lead")}</p>
      <Suspense fallback={<div className="mt-6 h-9" />}>
        <KindFilter kinds={kindsOf(videos)} total={videos.length} />
      </Suspense>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => (
          <div key={v.slug} data-kind={v.kind}>
            <VideoCard video={v} />
          </div>
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 6: The `/learn` block.** In `learn/page.tsx` import `VideoCard, fetchLearnVideos` from `@/entities/learn-video`; add to the `Promise.all` (and the destructuring, as `tVideos, videos`):

```ts
    getTranslations({ locale, namespace: "learnVideos" }),
    // no answer → no block; the page itself needs no API
    fetchLearnVideos(locale as Locale, { limit: 3, ttl: 3600 }).catch(() => []),
```

and before `{/* Комбинации + словарь */}`:

```tsx
      {/* Видео — the three latest; absent until the language has one */}
      {videos.length > 0 && (
        <section className={SECTION}>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={H2}>{tVideos("title")}</h2>
            <Link href="/learn/videos" className={cn(MORE, FOCUS_RING)}>
              {tVideos("allVideos")} →
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {videos.map((v) => (
              <VideoCard key={v.slug} video={v} />
            ))}
          </div>
        </section>
      )}
```

- [ ] **Step 7: Check** — `npm test && npx tsc --noEmit && npm run lint`, then `NEXT_PUBLIC_API_URL=http://localhost:9 npm run build`. Expected: PASS; the build must succeed although the API is unreachable.
- [ ] **Step 8: Commit** — `git add web && git commit -m "feat(web): список видео, пункт меню и блок в обучении"`

---

### Task 11: Player and video page

**Files:**
- Create: `web/src/entities/learn-video/ui/video-player.tsx`, `web/src/app/[locale]/learn/videos/[slug]/page.tsx`
- Modify: `web/src/entities/learn-video/index.ts`

- [ ] **Step 1: The player**, `ui/video-player.tsx`. One rule drives it: a position that cannot be set yet waits in `pending` and is applied on `loadedmetadata`.

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useIsDesktop } from "@/shared/lib";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";
import type { LearnVideoDetail } from "@/types/api";
import { activeChapter, formatDuration, parseStart, qualities, startQuality, type Quality } from "../lib/video";

type VideoPlayerProps = { video: Pick<LearnVideoDetail, "title" | "url1080" | "url720" | "posterUrl" | "durationSec" | "chapters">; children?: React.ReactNode };
type Pending = { time: number; rate: number };

/** Native player + quality switch + chapters. Nothing but the poster loads before the first play (or ?t=). */
export const VideoPlayer = ({ video, children }: VideoPlayerProps) => {
  const t = useTranslations("learnVideos");
  const ref = useRef<HTMLVideoElement>(null);
  const pending = useRef<Pending | null>(null);
  const desktop = useIsDesktop();
  const list = qualities(video);
  // null until the first play: then it is fixed, so turning a phone never swaps the file mid-video
  const [chosen, setChosen] = useState<Quality["name"] | null>(null);
  const [chapter, setChapter] = useState(-1);
  const [failed, setFailed] = useState(false);
  const quality = chosen ?? startQuality(list, desktop);
  const src = list.find((q) => q.name === quality)!.url;

  const play = (v: HTMLVideoElement) => void v.play().catch(() => {}); // refused autoplay or a failed load (onError shows it)

  useEffect(() => {
    const v = ref.current;
    const start = parseStart(window.location.search, video.durationSec);
    if (!v || start === null) return;
    pending.current = { time: start, rate: 1 };
    v.preload = "metadata";
    v.load();
  }, [video.durationSec]);

  const seek = (time: number) => {
    const v = ref.current;
    if (!v) return;
    if (v.readyState >= HTMLMediaElement.HAVE_METADATA) v.currentTime = time;
    else pending.current = { time, rate: v.playbackRate };
    play(v);
  };

  const switchTo = (name: Quality["name"]) => {
    const v = ref.current;
    if (!v || name === quality) return;
    const started = v.currentTime > 0 || !v.paused;
    if (started) pending.current = { time: v.currentTime, rate: v.playbackRate };
    const resume = !v.paused;
    if (started) v.preload = "metadata";
    setChosen(name);
    // after React has put the new src on the element
    if (resume) requestAnimationFrame(() => play(v));
  };

  const retry = () => {
    const v = ref.current;
    if (!v) return;
    pending.current ??= { time: v.currentTime, rate: v.playbackRate };
    setFailed(false);
    v.load();
    play(v);
  };

  return (
    <div>
      <div className="relative aspect-video overflow-hidden rounded-tile border border-ink/9 bg-black">
        <video
          ref={ref}
          src={src}
          poster={video.posterUrl}
          aria-label={video.title}
          controls
          playsInline
          preload="none"
          className="size-full"
          onPlay={() => setChosen((c) => c ?? quality)}
          onLoadedMetadata={(e) => {
            const p = pending.current;
            pending.current = null;
            if (!p) return;
            e.currentTarget.currentTime = p.time;
            e.currentTarget.playbackRate = p.rate;
          }}
          onTimeUpdate={(e) => setChapter(activeChapter(video.chapters, e.currentTarget.currentTime))}
          onError={() => setFailed(true)}
        />
        {failed && (
          <div role="alert" className="absolute inset-0 grid place-content-center justify-items-center gap-3 bg-black/85 p-4 text-center text-white">
            <p className="text-sm">{t("error")}</p>
            <button type="button" onClick={retry} className={cn("h-10 cursor-pointer rounded-full bg-white px-5 text-sm font-semibold text-black", FOCUS_RING)}>
              {t("retry")}
            </button>
          </div>
        )}
      </div>

      {list.length > 1 && (
        <div role="group" aria-label={t("quality")} className="mt-3 flex items-center justify-end gap-2 text-13">
          <span className="text-muted-foreground">{t("quality")}</span>
          {list.map((q) => (
            <button
              key={q.name}
              type="button"
              aria-pressed={q.name === quality}
              onClick={() => switchTo(q.name)}
              className={cn("h-8 cursor-pointer rounded-full px-3 font-semibold", q.name === quality ? "bg-ink text-ground" : "bg-surface-2 text-muted-foreground hover:text-foreground", FOCUS_RING)}
            >
              {q.name}p
            </button>
          ))}
        </div>
      )}

      {children}

      {video.chapters.length > 0 && (
        <section className="mt-6">
          <h2 className="text-xl md:text-[22px]">{t("chapters")}</h2>
          <ol className="mt-3 flex flex-col gap-1">
            {video.chapters.map((c, i) => (
              <li key={c.t}>
                <button
                  type="button"
                  aria-current={i === chapter ? "true" : undefined}
                  onClick={() => seek(c.t)}
                  className={cn("flex w-full cursor-pointer items-baseline gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface-2", i === chapter && "bg-surface-2 font-semibold", FOCUS_RING)}
                >
                  <span className="num w-14 shrink-0 text-brand-text">{formatDuration(c.t)}</span>
                  {c.title}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};
```

Export it: `export { VideoPlayer } from "./ui/video-player";`.

`children` (the title and date) go between the player and the chapters, as the spec orders them.

- [ ] **Step 2: The page**, `learn/videos/[slug]/page.tsx`:

```tsx
// /learn/videos/<slug> — one teaching video. A video that exists only in the other language sends to this language's list,
// so the header's language switch never lands on a 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getFormatter, getTranslations, setRequestLocale } from "next-intl/server";
import { JsonLd } from "@/components/seo/json-ld";
import { VideoCard, VideoPlayer, fetchLearnVideo, learnVideoLd } from "@/entities/learn-video";
import { Link, redirect } from "@/i18n/navigation";
import { localName } from "@/lib/derive";
import { formatDate } from "@/lib/format";
import { learnBreadcrumb } from "@/lib/learn/json-ld";
import { learnLinks } from "@/lib/learn/link-title";
import { pageMetadata } from "@/lib/page-metadata";
import { alternates, metaDescription, type Locale } from "@/lib/seo";
import { FOCUS_RING, PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ locale: string; slug: string }> };
const PILL = cn("inline-flex h-9 items-center rounded-full bg-surface-2 px-4 text-sm font-semibold hover:text-brand-text", FOCUS_RING);

// No paths at build time: each page is rendered on the first visit, then cached until the API expires its tags.
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  const found = await fetchLearnVideo(slug, locale);
  if (!found || !("video" in found)) return {};
  const { video } = found;
  const path = `/learn/videos/${video.slug}`;
  return {
    ...pageMetadata({ locale, path, title: video.title, description: metaDescription(video.description), image: { url: video.posterUrl, alt: video.title } }),
    alternates: alternates(path, locale, video.langs),
  };
}

export default async function LearnVideoPage({ params }: Props) {
  const { locale: l, slug } = await params;
  const locale = l as Locale;
  setRequestLocale(locale);
  const found = await fetchLearnVideo(slug, locale);
  if (!found) notFound();
  if (!("video" in found)) return redirect({ href: "/learn/videos", locale });
  const { video } = found;
  const [t, tl, tNav, format] = await Promise.all([
    getTranslations({ locale, namespace: "learnVideos" }),
    getTranslations({ locale, namespace: "learn" }),
    getTranslations({ locale, namespace: "nav" }),
    getFormatter({ locale }),
  ]);
  const links = await learnLinks(locale, video.links, (tool) => tl(`tools.hub.${tool}.name`));
  const groups = [
    { title: t("players"), items: video.players.map((p) => ({ href: `/players/${p.slug}`, title: localName(p, locale) })) },
    { title: t("festival"), items: video.festival ? [{ href: `/events/${video.festival.slug}`, title: localName(video.festival, locale) }] : [] },
    { title: t("links"), items: links },
  ].filter((g) => g.items.length > 0);

  return (
    <div className={cn(PAGE, "pb-20")}>
      <JsonLd
        data={[
          learnVideoLd(video, locale),
          learnBreadcrumb(locale, tNav("home"), [[tl("title"), "/learn"], [t("title"), "/learn/videos"], [video.title, `/learn/videos/${video.slug}`]]),
        ]}
      />
      <nav aria-label={tl("breadcrumb")} className="pt-4 text-xs text-muted-foreground md:pt-7 md:text-13">
        <Link href="/learn" className="hover:text-ink">{tl("title")}</Link>
        <span aria-hidden className="mx-1.5 opacity-50">/</span>
        <Link href="/learn/videos" className="hover:text-ink">{t("title")}</Link>
      </nav>
      <article className="mx-auto mt-5 max-w-[960px]">
        <VideoPlayer key={video.slug} video={video}>
          <h1 className="mt-5 text-[26px] leading-[1.12] md:text-[38px]">{video.title}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {t(`kind.${video.kind}`)} · {formatDate(format, video.publishedAt)}
          </p>
        </VideoPlayer>
        <p className="mt-6 text-[15px] leading-[1.65] whitespace-pre-line md:text-base">{video.description}</p>
        {groups.map((g) => (
          <section key={g.title} className="mt-8">
            <h2 className="text-xl md:text-[22px]">{g.title}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {g.items.map((i) => (
                <Link key={i.href} href={i.href} className={PILL}>{i.title}</Link>
              ))}
            </div>
          </section>
        ))}
      </article>
      {video.related.length > 0 && (
        <section className="mt-12 md:mt-16">
          <h2 className="text-[21px] leading-[1.2] md:text-[28px]">{t("related")}</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {video.related.map((v) => (
              <VideoCard key={v.slug} video={v} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Check** — `cd web && npm test && npx tsc --noEmit && npm run lint`. Expected: PASS. If `localName` refuses the player type, pass `{ nameEn: p.nameEn, nameRu: p.nameRu }`.
- [ ] **Step 4: Commit** — `git add web && git commit -m "feat(web): страница видео с плеером и главами"`

---

### Task 12: Sitemap and llms.txt

**Files:**
- Modify: `web/src/lib/sitemap.ts`, `web/src/app/sitemaps/sitemap.ts`, `web/public/llms.txt`
- Test: `web/src/lib/sitemap.test.ts`

- [ ] **Step 1: Write the failing test** (import `learnVideoEntries`):

```ts
describe("learnVideoEntries", () => {
  const v = (slug: string, lang: "ru" | "en") => ({ slug, lang, updatedAt: "2026-12-23T10:00:00.000Z", posterUrl: "https://cdn/p.jpg" });
  it("a pair gets hreflang, a single one does not; the list only in languages that have videos", () => {
    const e = learnVideoEntries([v("a", "ru"), v("a", "en"), v("b", "ru")]);
    expect(e.filter((x) => x.url.endsWith("/learn/videos/a"))).toHaveLength(2);
    const b = e.filter((x) => x.url.endsWith("/learn/videos/b"));
    expect(b).toEqual([expect.objectContaining({ url: absoluteUrl("/learn/videos/b", "ru"), images: ["https://cdn/p.jpg"] })]);
    expect(b[0].alternates).toBeUndefined();
    expect(learnVideoEntries([v("b", "ru")]).map((x) => x.url)).toEqual([absoluteUrl("/learn/videos", "ru"), absoluteUrl("/learn/videos/b", "ru")]);
    expect(learnVideoEntries([])).toEqual([]);
  });
});
```

Run: `cd web && npx vitest run src/lib/sitemap.test.ts`. Expected: FAIL, not a function.

- [ ] **Step 2: Implement** in `sitemap.ts` (add `SitemapLearnVideo` to both the type import and the re-export):

```ts
/** Teaching videos and their list, each only in the languages it exists in. */
export function learnVideoEntries(videos: SitemapLearnVideo[]): MetadataRoute.Sitemap {
  const langsOf = (rows: SitemapLearnVideo[]) => routing.locales.filter((l) => rows.some((r) => r.lang === l));
  if (videos.length === 0) return [];
  const slugs = [...new Set(videos.map((v) => v.slug))];
  return [
    ...localizedEntries("/learn/videos", langsOf(videos), { changeFrequency: "weekly", priority: 0.7 }),
    ...slugs.flatMap((slug) => {
      const rows = videos.filter((v) => v.slug === slug);
      return localizedEntries(`/learn/videos/${slug}`, langsOf(rows), {
        lastModified: rows.map((r) => r.updatedAt).sort().at(-1), changeFrequency: "monthly", priority: 0.7, images: [rows[0].posterUrl],
      });
    }),
  ];
}
```

In `app/sitemaps/sitemap.ts` fetch them with the `pages` lists and append:

```ts
    const [players, festivals, streams, videos] = await Promise.all([
      sitemapFetchOrThrow<SitemapPlayer[]>("/players/sitemap", revalidate),
      sitemapFetchOrThrow<SitemapFestival[]>("/festivals/sitemap", revalidate),
      sitemapFetchOrThrow<SitemapStream[]>("/streams/sitemap", revalidate),
      // not «OrThrow»: the web may be deployed before the API that has this route
      sitemapFetch<SitemapLearnVideo[]>("/learn/videos/sitemap", revalidate),
    ]);
    return [...pagesEntries(players, festivals, streams), ...learnVideoEntries(videos ?? [])];
```

In `llms.txt`, after the «Learn» line: `- [Videos](https://poker-loop.com/en/learn/videos): tournament, deep run and hand review videos with chapters`. **Commit that line only once an English video is live**: until then the link redirects to `/learn`.

- [ ] **Step 3: Run it** — `npm test && npx tsc --noEmit && npm run lint`. Expected: PASS.
- [ ] **Step 4: Commit** — `git add web/src && git commit -m "feat(web): видео обучения в sitemap"`

---

### Task 13: End-to-end check with a real video

- [ ] **Step 1:** start the local database, `npx prisma migrate deploy` in `api`, then `npm run dev` in `api` and `web`. Confirm that `parser/.env` has the local `API_URL` before any write.
- [ ] **Step 2:** with a short (2–3 min) 16:9 cut the owner agrees to, run `videos encode → poster → upload → add` through `parser/bin/nr-admin` of this worktree. S3 is the shared bucket, so use the slug `test-video`. This also proves that novps S3 accepts multipart uploads.
- [ ] **Step 3:** run `upload` again: it finishes in seconds and uploads nothing.
- [ ] **Step 4:** check in Chrome at 1280 and 390, both themes: hidden → no menu item, no block, `/ru/learn/videos` redirects to `/ru/learn`. After `videos show` → all three appear; the filter works; nothing but the poster loads before play (network panel); chapters seek; the quality switch keeps the position, speed and pause; `?t=60` starts there; `/en/learn/videos/test-video` redirects to `/en/learn`.
- [ ] **Step 5:** ask the owner to check playback, seeking and the quality switch in Safari on an iPhone (local address over Wi-Fi).
- [ ] **Step 6:** `videos remove test-video ru --yes`: the answer lists three `deleted` files and no `failed`, and `/learn/videos/test-video?lang=ru` of the local API answers 404. The CDN may keep serving its cached copy for up to 30 days, which is expected.
- [ ] **Step 7:** `npm test` in all three packages, `npm run build` in `web`. Then use superpowers:requesting-code-review and superpowers:finishing-a-development-branch.

## Release

1. The API with the migration goes first, then the web. Nothing is visible until the first video.
2. The owner checks the novps CDN traffic price and the rights to the WSOP and Triton footage.
3. The first video goes to prod through `/video add`. After the first English one, add the `llms.txt` line.
