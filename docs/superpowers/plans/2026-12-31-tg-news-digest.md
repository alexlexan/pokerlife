# Telegram News Digest Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each Telegram channel gets a digest at 09:00 and 19:00 local time (RU — Moscow, EN — New York) instead of one message per news post.

**Architecture:** The api cron keeps ticking every minute. Pure `slots.ts` says which digest is due, pure `digest.ts` renders it, `publish.ts` claims a `ChannelDigest` row (unique per language and slot), sends it and keeps it in step with edits on the site. The newsroom writes a short paragraph per news (`brief` / `briefEn`) and sends it with the card priority at publish.

**Tech Stack:** TypeScript, Express 5, Prisma 7 / PostgreSQL, node-cron, vitest, Telegram Bot API, Notion API.

**Spec:** `docs/superpowers/specs/2026-12-31-tg-news-digest-design.md`

**Before you start**
- Work in a worktree: `git worktree add ../PokerLife-tg-digest -b feat/tg-news-digest main`; the scheduled newsroom runs use the main working copy. Run `npm ci` in `api/` and `parser/`, then `npx prisma generate` in `api/`.
- The spec and this plan are uncommitted in the main copy: copy both files into the worktree and commit them first.
- `newsroom/guides/tone.md` has uncommitted owner edits in the main copy (section «Скандалы»). Do not copy or revert them. This plan touches a different section.

## Files

| File | Responsibility |
|---|---|
| `api/prisma/schema.prisma`, `api/prisma/migrations/20261231120000_channel_digest/` | `Post.brief/briefEn/priority`, `ChannelDigest`, `ChannelPost.digestId/position` |
| `api/src/lib/agentPost.ts` | accepts the new post fields |
| `api/src/lib/tgNews/slots.ts` (new) | which digest is due |
| `api/src/lib/tgNews/digest.ts` (new) | news → message |
| `api/src/lib/tgNews/publish.ts` | choose, claim, send, sync |
| `api/scripts/tg-digest-preview.ts` (new) | send a sample to a test channel |
| `parser/src/newsroom/{card,validate,admin,cards,publish,cli}.ts` | card fields and payload |
| `newsroom/guides/tone.md`, `.claude/agents/{writer,translator,publisher,proofreader}.md` | the rule and the steps |

---

### Task 1: Database

**Files:**
- Modify: `api/prisma/schema.prisma` (model `Post`, model `ChannelPost`)
- Create: `api/prisma/migrations/20261231120000_channel_digest/migration.sql`

- [ ] **Step 1: Schema.** In `model Post`, after `titleEn`:

```prisma
  /// The news in one short paragraph for the Telegram digest (newsroom/guides/tone.md «Абзац для сводки»)
  brief         String?
  briefEn       String?
  /// Card priority, 1 (most important) – 5: the order in the digest. Null = older posts
  priority      Int?
```

In `model ChannelPost`, after `createdAt`:

```prisma
  /// The digest that carries the post; null = its own message (before the digests, 2026-12)
  digestId      String?
  digest        ChannelDigest?   @relation(fields: [digestId], references: [id], onDelete: Cascade)
  /// Place in the digest, from 0
  position      Int?
```

and `@@index([digestId])` next to its other indexes. After the model:

```prisma
enum ChannelDigestState {
  /// Claimed, the request is out. Stays here when no answer came: not retried, the message may be in the channel
  SENDING
  /// Telegram answered with an error: sent again after nextAttemptAt
  RETRY
  SENT
  /// Nothing to send in this slot, or a single news post that waits for the next one
  SKIPPED
  FAILED
  /// Removed from the channel (all its news hidden, or deleted by hand)
  DELETED
}

/// One digest message: two a day per language (lib/tgNews/publish.ts)
model ChannelDigest {
  id            String             @id @default(cuid())
  /// "ru" | "en"
  lang          String
  /// Local date and part of the day: "2026-12-31-morning"
  slot          String
  chat          String
  messageId     Int?
  state         ChannelDigestState @default(SENDING)
  attempts      Int                @default(1)
  nextAttemptAt DateTime?          @db.Timestamptz(3)
  /// Hash of the message in the channel
  hash          String?
  /// Hash of the posts' updatedAt and visibility the message was last checked against
  stamp         String?
  sentAt        DateTime?          @db.Timestamptz(3)
  createdAt     DateTime           @default(now()) @db.Timestamptz(3)
  posts         ChannelPost[]

  @@unique([lang, slot])
  @@index([lang, state, sentAt])
}
```

- [ ] **Step 2: Migration** `migration.sql`:

```sql
-- AlterTable
ALTER TABLE "Post" ADD COLUMN "brief" TEXT,
ADD COLUMN "briefEn" TEXT,
ADD COLUMN "priority" INTEGER;

-- CreateEnum
CREATE TYPE "ChannelDigestState" AS ENUM ('SENDING', 'RETRY', 'SENT', 'SKIPPED', 'FAILED', 'DELETED');

-- CreateTable
CREATE TABLE "ChannelDigest" (
    "id" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "chat" TEXT NOT NULL,
    "messageId" INTEGER,
    "state" "ChannelDigestState" NOT NULL DEFAULT 'SENDING',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "nextAttemptAt" TIMESTAMPTZ(3),
    "hash" TEXT,
    "stamp" TEXT,
    "sentAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelDigest_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "ChannelPost" ADD COLUMN "digestId" TEXT,
ADD COLUMN "position" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "ChannelDigest_lang_slot_key" ON "ChannelDigest"("lang", "slot");
CREATE INDEX "ChannelDigest_lang_state_sentAt_idx" ON "ChannelDigest"("lang", "state", "sentAt");
CREATE INDEX "ChannelPost_digestId_idx" ON "ChannelPost"("digestId");

-- AddForeignKey
ALTER TABLE "ChannelPost" ADD CONSTRAINT "ChannelPost_digestId_fkey" FOREIGN KEY ("digestId") REFERENCES "ChannelDigest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Telegram refused these single posts and they were never sent: they go into the first digest
DELETE FROM "ChannelPost" WHERE "state" = 'RETRY';
```

- [ ] **Step 3: Apply to the local db and check for drift**

Run in `api/`: `npx prisma migrate dev && npx prisma generate`
Expected: `20261231120000_channel_digest` applied, no new migration offered. `DATABASE_URL` must be the local db.

- [ ] **Step 4: Commit**

```bash
git add api/prisma && git commit -m "feat(api): tables for Telegram news digests"
```

---

### Task 2: Post API accepts brief, briefEn, priority

**Files:**
- Modify: `api/src/lib/agentPost.ts`
- Test: `api/src/lib/agentPost.test.ts`

- [ ] **Step 1: Failing tests** (append):

```ts
describe("digest fields", () => {
  const base = { notionPageId: "p1", origin: "WEB", title: "T", text: "x", category: "EVENTS" };

  it("takes brief, briefEn and priority on publish", () => {
    const r = parsePostBody({ ...base, brief: "Абзац.", briefEn: "Paragraph.", priority: 2 }, "create");
    expect("data" in r && r.data).toMatchObject({ brief: "Абзац.", briefEn: "Paragraph.", priority: 2 });
  });

  it("rejects a long paragraph and a priority outside 1–5", () => {
    expect(parsePostBody({ ...base, brief: "a".repeat(301) }, "create")).toEqual({ error: expect.stringContaining("brief must be at most 300") });
    expect(parsePostBody({ ...base, priority: 0 }, "create")).toEqual({ error: expect.stringContaining("priority") });
    expect(parsePostBody({ ...base, priority: 6 }, "create")).toEqual({ error: expect.stringContaining("priority") });
  });

  it("lets an edit change or clear the paragraph, with the same limit", () => {
    expect(parsePostEdit({ brief: "Новый.", briefEn: null })).toMatchObject({ data: { brief: "Новый.", briefEn: null } });
    expect(parsePostEdit({ briefEn: "a".repeat(301) })).toEqual({ error: expect.stringContaining("briefEn must be at most 300") });
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/agentPost.test.ts` in `api/`. Expected: the 3 new tests FAIL.

- [ ] **Step 3: Implement.** Add to `POST_FIELDS`: `brief: "string", briefEn: "string", priority: "int",`. Add above `parsePostBody`:

```ts
/** The paragraph for the Telegram digest (newsroom/guides/tone.md «Абзац для сводки»). */
export const BRIEF_MAX = 300;
function briefError(data: Record<string, unknown>): string | null {
  for (const k of ["brief", "briefEn"]) {
    const v = data[k];
    if (typeof v === "string" && v.length > BRIEF_MAX) return `${k} must be at most ${BRIEF_MAX} characters (got ${v.length})`;
  }
  return null;
}
```

In `parsePostBody`, right after `const data = fields.data;`:

```ts
  const briefErr = briefError(data);
  if (briefErr) return { error: briefErr };
  if (typeof data.priority === "number" && (data.priority < 1 || data.priority > 5)) return { error: "priority must be from 1 (most important) to 5" };
```

Change `EDIT_TEXT` to:

```ts
const EDIT_TEXT = ["title", "titleEn", "text", "textEn", "brief", "briefEn", "imageCredit"] as const;
```

In `parsePostEdit`, right after the `nothing to edit` line:

```ts
  const briefErr = briefError(data);
  if (briefErr) return { error: briefErr };
```

- [ ] **Step 4:** Run the same command. Expected: PASS. Then `npx tsc --noEmit`: no errors.
- [ ] **Step 5: Commit** `git add api/src/lib && git commit -m "feat(api): posts take a digest paragraph and a priority"`

---

### Task 3: Digest slots

**Files:**
- Create: `api/src/lib/tgNews/slots.ts`
- Test: `api/src/lib/tgNews/slots.test.ts`

- [ ] **Step 1: Failing test**

```ts
import { describe, expect, it } from "vitest";
import { dueSlot } from "./slots";

const at = (iso: string) => new Date(iso);

describe("dueSlot", () => {
  it("RU: 09:00 and 19:00 in Moscow", () => {
    expect(dueSlot("ru", at("2026-12-31T05:59:59Z"))).toBeNull();
    expect(dueSlot("ru", at("2026-12-31T06:00:00Z"))).toEqual({
      key: "2026-12-31-morning", part: "morning", at: at("2026-12-31T06:00:00Z"), previous: at("2026-12-30T16:00:00Z"),
    });
    expect(dueSlot("ru", at("2026-12-31T16:00:00Z"))).toEqual({
      key: "2026-12-31-evening", part: "evening", at: at("2026-12-31T16:00:00Z"), previous: at("2026-12-31T06:00:00Z"),
    });
  });

  it("is due for 3 hours", () => {
    expect(dueSlot("ru", at("2026-12-31T08:59:59Z"))?.part).toBe("morning");
    expect(dueSlot("ru", at("2026-12-31T09:00:00Z"))).toBeNull();
  });

  it("EN: New York, winter and summer time", () => {
    expect(dueSlot("en", at("2027-01-15T14:00:00Z"))?.key).toBe("2027-01-15-morning");
    expect(dueSlot("en", at("2027-01-15T13:59:00Z"))).toBeNull();
    expect(dueSlot("en", at("2027-07-15T13:00:00Z"))?.key).toBe("2027-07-15-morning");
  });

  it("EN: the evening slot falls on the next UTC day but keeps the local date", () => {
    expect(dueSlot("en", at("2027-01-16T00:30:00Z"))?.key).toBe("2027-01-15-evening");
  });

  it("EN: the day the clocks change", () => {
    expect(dueSlot("en", at("2027-03-14T13:00:00Z"))).toMatchObject({
      key: "2027-03-14-morning", at: at("2027-03-14T13:00:00Z"), previous: at("2027-03-14T00:00:00Z"),
    });
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/tgNews/slots.test.ts`. Expected: FAIL, cannot find `./slots`.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/tgNews/slots.ts — when a channel's digests go out. Pure.
import type { Locale } from "../notify/texts";

export type DigestPart = "morning" | "evening";
export type Slot = {
  /** Local date and part: "2026-12-31-morning" */
  key: string;
  part: DigestPart;
  at: Date;
  /** The slot before this one */
  previous: Date;
};

const ZONE: Record<Locale, string> = { ru: "Europe/Moscow", en: "America/New_York" };
const HOURS: [DigestPart, number][] = [["morning", 9], ["evening", 19]];
/** A digest the api could not send in time (it was down) still goes out this long after its slot. */
export const LATE_MS = 3 * 60 * 60_000;

/** The wall clock in `zone`, as if it were UTC. */
function wallClock(zone: string, t: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date(t));
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
}

/** The moment the clock in `zone` shows `wall`. The second pass is for a guess on the other side of a clock change. */
function fromWallClock(zone: string, wall: number): Date {
  let t = wall;
  for (let i = 0; i < 2; i++) t = wall - (wallClock(zone, t) - t);
  return new Date(t);
}

/** The digest to send now, or null outside the LATE_MS after a slot. */
export function dueSlot(lang: Locale, now: Date): Slot | null {
  const zone = ZONE[lang];
  const today = new Date(wallClock(zone, now.getTime()));
  const slots = [-2, -1, 0].flatMap((shift) => HOURS.map(([part, hour]) => {
    const wall = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + shift, hour);
    return { key: `${new Date(wall).toISOString().slice(0, 10)}-${part}`, part, at: fromWallClock(zone, wall) };
  }));
  const i = slots.filter((s) => s.at <= now).length - 1; // in time order
  if (i < 1 || now.getTime() - slots[i].at.getTime() >= LATE_MS) return null;
  return { ...slots[i], previous: slots[i - 1].at };
}
```

- [ ] **Step 4:** Run the test and `npx tsc --noEmit`. Expected: PASS, no errors.
- [ ] **Step 5: Commit** `git add api/src/lib/tgNews && git commit -m "feat(api): digest slots, 09:00 and 19:00 in each channel's time zone"`

---

### Task 4: Digest message

**Files:**
- Create: `api/src/lib/tgNews/digest.ts`
- Test: `api/src/lib/tgNews/digest.test.ts`

- [ ] **Step 1: Failing test**

```ts
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { digestMessage, isReady, orderNews, visibleLength, type DigestPost } from "./digest";

const post = (slug: string, o: Partial<DigestPost> = {}): DigestPost => ({
  id: slug, slug, title: `Заголовок ${slug}`, titleEn: `Title ${slug}`, text: "Текст", textEn: "Text",
  brief: `Абзац ${slug}.`, briefEn: `Brief ${slug}.`, priority: 3, mediaUrls: [`https://cdn/${slug}.jpg`], mediaHiddenEn: [],
  insertedAt: new Date("2026-12-31T00:00:00Z"), ...o,
});
const many = (n: number, o: Partial<DigestPost> = {}) => Array.from({ length: n }, (_, i) => post(`p${i}`, o));

beforeEach(() => vi.stubEnv("FRONTEND_URL", "https://poker-loop.com"));
afterEach(() => vi.unstubAllEnvs());

describe("digestMessage", () => {
  it("builds the digest in each language", () => {
    expect(digestMessage([post("a"), post("b")], "ru", "morning")).toEqual({
      html: "<b>Покер к утру: главное</b>"
        + '\n\n<b>Заголовок a</b>\nАбзац a. <a href="https://poker-loop.com/ru/posts/a">Читать →</a>'
        + '\n\n<b>Заголовок b</b>\nАбзац b. <a href="https://poker-loop.com/ru/posts/b">Читать →</a>',
      image: "https://cdn/a.jpg",
      used: 2,
    });
    expect(digestMessage([post("a")], "en", "evening")?.html).toBe(
      '<b>Poker today: top stories</b>\n\n<b>Title a</b>\nBrief a. <a href="https://poker-loop.com/en/posts/a">Read →</a>');
  });

  it("shows a post without a paragraph as its title and link", () => {
    expect(digestMessage([post("a", { brief: null })], "ru", "evening")?.html).toContain('<b>Заголовок a</b>\n<a href=');
  });

  it("lists the 7th and later as title links", () => {
    const html = digestMessage(many(8), "ru", "morning")!.html;
    expect(html).toContain("<b>Заголовок p5</b>");
    expect(html).toContain('<b>Ещё</b>\n• <a href="https://poker-loop.com/ru/posts/p6">Заголовок p6</a>\n• <a href="https://poker-loop.com/ru/posts/p7">Заголовок p7</a>');
    expect(html).not.toContain("Абзац p6.");
  });

  it("escapes HTML", () => {
    expect(digestMessage([post("a", { title: "A <b> & B", brief: "1 < 2" })], "ru", "morning")!.html).toContain("<b>A &lt;b&gt; &amp; B</b>\n1 &lt; 2 ");
  });

  it("takes the first usable image: no videos, in English none with Russian text", () => {
    const posts = [post("v", { mediaUrls: ["https://cdn/v.mp4"] }), post("a", { mediaHiddenEn: ["https://cdn/a.jpg"] }), post("b")];
    expect(digestMessage(posts, "ru", "morning")!.image).toBe("https://cdn/a.jpg");
    expect(digestMessage(posts, "en", "morning")!.image).toBe("https://cdn/b.jpg");
  });

  it("over the limit drops paragraphs from the bottom, then title links", () => {
    const long = digestMessage(many(6, { title: "T".repeat(500), brief: "b".repeat(300) }), "ru", "morning")!;
    expect(visibleLength(long.html)).toBeLessThanOrEqual(4096);
    expect(long.used).toBe(6);
    expect(long.html.split("b".repeat(300)).length - 1).toBeLessThan(6);
    const links = digestMessage(many(60, { title: "T".repeat(100) }), "ru", "morning")!;
    expect(visibleLength(links.html)).toBeLessThanOrEqual(4096);
    expect(links.used).toBeGreaterThan(6);
    expect(links.used).toBeLessThan(60);
  });

  it("is null without news", () => expect(digestMessage([], "ru", "morning")).toBeNull());
});

describe("orderNews and isReady", () => {
  it("orders by priority (none last), then the older first", () => {
    const d = (h: number) => new Date(Date.UTC(2026, 11, 31, h));
    const posts = [post("none", { priority: null }), post("late", { priority: 1, insertedAt: d(5) }), post("low", { priority: 4 }), post("early", { priority: 1, insertedAt: d(2) })];
    expect(orderNews(posts).map((p) => p.slug)).toEqual(["early", "late", "low", "none"]);
  });

  it("is ready with a title and a text in the language", () => {
    expect(isReady(post("a", { textEn: null }), "en")).toBe(false);
    expect(isReady(post("a", { textEn: null }), "ru")).toBe(true);
    expect(isReady(post("a", { title: " " }), "ru")).toBe(false);
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/tgNews/digest.test.ts`. Expected: FAIL, cannot find `./digest`.

- [ ] **Step 3: Implement**

```ts
// api/src/lib/tgNews/digest.ts — several news posts as one Telegram message. Pure.
import { isVideoUrl } from "../mediaHosts";
import { absoluteUrl, escapeHtml, type Locale } from "../notify/texts";
import { MESSAGE_MAX, type ChannelMessage, type NewsPost } from "./message";
import type { DigestPart } from "./slots";

export type DigestPost = NewsPost & { id: string; brief: string | null; briefEn: string | null; priority: number | null; insertedAt: Date };

/** News with a paragraph; the rest are title links. */
export const FULL_ITEMS = 6;

const TEXT = {
  ru: { morning: "Покер к утру: главное", evening: "Покер за день: главное", read: "Читать →", more: "Ещё" },
  en: { morning: "Poker this morning: top stories", evening: "Poker today: top stories", read: "Read →", more: "More" },
} as const;

const titleOf = (p: DigestPost, lang: Locale) => (lang === "en" ? p.titleEn : p.title)?.trim() ?? "";
const briefOf = (p: DigestPost, lang: Locale) => (lang === "en" ? p.briefEn : p.brief)?.trim() ?? "";

/** The post exists in this language (EN waits for the translation). */
export const isReady = (p: DigestPost, lang: Locale): boolean => !!titleOf(p, lang) && !!(lang === "en" ? p.textEn : p.text)?.trim();

/** Most important first (1–5, none last), then the older. */
export function orderNews<T extends DigestPost>(posts: T[]): T[] {
  return [...posts].sort((a, b) => (a.priority ?? 9) - (b.priority ?? 9) || a.insertedAt.getTime() - b.insertedAt.getTime());
}

/** What Telegram counts: the text after the HTML is parsed. */
export const visibleLength = (html: string): number => html.replace(/<[^>]+>/g, "").replace(/&(lt|gt|amp|quot);/g, "x").length;

function render(posts: DigestPost[], lang: Locale, part: DigestPart, briefs: number): string {
  const t = TEXT[lang];
  const link = (p: DigestPost, label: string) => `<a href="${escapeHtml(absoluteUrl(`/posts/${p.slug}`, lang))}">${escapeHtml(label)}</a>`;
  const blocks = [`<b>${t[part]}</b>`];
  posts.slice(0, FULL_ITEMS).forEach((p, i) => {
    const brief = i < briefs ? briefOf(p, lang) : "";
    blocks.push(`<b>${escapeHtml(titleOf(p, lang))}</b>\n${brief ? `${escapeHtml(brief)} ` : ""}${link(p, t.read)}`);
  });
  const rest = posts.slice(FULL_ITEMS);
  if (rest.length) blocks.push([`<b>${t.more}</b>`, ...rest.map((p) => `• ${link(p, titleOf(p, lang))}`)].join("\n"));
  return blocks.join("\n\n");
}

/** `posts` in the order to show. `used` — how many of them fitted (from the start). Null = no news. */
export function digestMessage(posts: DigestPost[], lang: Locale, part: DigestPart): (ChannelMessage & { used: number }) | null {
  let used = posts.length;
  let briefs = Math.min(FULL_ITEMS, used);
  let html = render(posts, lang, part, briefs);
  while (visibleLength(html) > MESSAGE_MAX && (briefs > 0 || used > 1)) {
    if (briefs > 0) briefs--;
    else used--;
    html = render(posts.slice(0, used), lang, part, briefs);
  }
  if (!used) return null;
  const image = posts.slice(0, used).flatMap((p) => p.mediaUrls.filter((u) => !isVideoUrl(u) && !(lang === "en" && p.mediaHiddenEn.includes(u))))[0] ?? null;
  return { html, image, used };
}
```

- [ ] **Step 4:** Run the test and `npx tsc --noEmit`. Expected: PASS, no errors.
- [ ] **Step 5: Commit** `git add api/src/lib/tgNews && git commit -m "feat(api): render several news posts as one Telegram digest"`

---

### Task 5: Send and sync digests

**Files:**
- Modify: `api/src/lib/tgNews/publish.ts`
- Test: `api/src/lib/tgNews/publish.test.ts` (replace the whole file)

- [ ] **Step 1: Replace the test file**

```ts
// Digest publisher against a small in-memory store: slots, carry-over, retries, no duplicates, edits, removals.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ db: null as any }));
vi.mock("../prisma", () => ({ get prisma() { return h.db; } }));

import { setBotFetch } from "./bot";
import { MAX_ATTEMPTS, RETRY_MS, UNAVAILABLE_MS, publishNews, resetNewsState } from "./publish";

const START = new Date("2026-12-22T12:00:00Z"); // 15:00 in Moscow: no slot is due
const EVENING = new Date("2026-12-22T16:00:30Z");
const MORNING = new Date("2026-12-23T06:00:30Z");
let posts: any[], rows: any[], digests: any[], config: Map<string, string>;
let calls: { method: string; body: any }[];
let answer: (method: string) => Response | Error;

const ok = () => new Response(JSON.stringify({ ok: true, result: { message_id: 100 + calls.length } }));
const fail = (status: number, description: string) => new Response(JSON.stringify({ ok: false, description }), { status });
const go = (d: Date) => vi.setSystemTime(d);
const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const sent = () => calls.filter((c) => c.method === "sendMessage");
const addPost = (id: string, o: any = {}) =>
  posts.push({
    id, slug: id, title: `RU ${id}`, titleEn: `EN ${id}`, text: "Текст", textEn: "Text", brief: `Абзац ${id}`, briefEn: `Brief ${id}`, priority: 3,
    mediaUrls: ["https://cdn/a.jpg"], mediaHiddenEn: [], origin: "WEB", published: true, hideEn: false, insertedAt: new Date(), updatedAt: new Date(), ...o,
  });
const edit = (id: string, o: any) => Object.assign(posts.find((p) => p.id === id), o, { updatedAt: new Date() });
const dup = () => Object.assign(new Error("dup"), { code: "P2002" });
const due = (r: any) => !r.nextAttemptAt || r.nextAttemptAt <= new Date();
const newRow = (data: any) => ({ id: `r${Math.random()}`, state: "SENDING", attempts: 1, messageId: null, nextAttemptAt: null, sentAt: null, hash: null, postUpdatedAt: null, digestId: null, position: null, ...data });

function store() {
  return {
    config: { upsert: async ({ where, create }: any) => {
      if (!config.has(where.key)) config.set(where.key, create.value);
      return { key: where.key, value: config.get(where.key) };
    } },
    post: {
      findUnique: async ({ where }: any) => posts.find((p) => p.id === where.id) ?? null,
      findMany: async ({ where }: any) => posts
        .filter((p) => where.id ? where.id.in.includes(p.id)
          : p.origin !== where.origin.not && p.published && (where.hideEn === undefined || p.hideEn === where.hideEn) && p.insertedAt >= where.insertedAt.gte)
        .map((p) => ({ ...p })),
    },
    channelPost: {
      findMany: async ({ where }: any) => rows.filter((r) => {
        if (where.digestId) return r.digestId === where.digestId;
        if (where.postId) return r.lang === where.lang && where.postId.in.includes(r.postId);
        return r.lang === where.lang && r.digestId === null && r.state === "SENT" && r.messageId != null && r.sentAt >= where.sentAt.gte && due(r);
      }).sort((a, b) => a.position - b.position).map((r) => ({ ...r })),
      update: async ({ where, data }: any) => Object.assign(rows.find((r) => r.id === where.id), data),
      updateMany: async ({ where, data }: any) => { rows.filter((r) => r.digestId === where.digestId).forEach((r) => Object.assign(r, data)); },
      deleteMany: async ({ where }: any) => { rows = rows.filter((r) => r.digestId !== where.digestId); },
    },
    channelDigest: {
      findUnique: async ({ where }: any) => digests.find((d) => d.lang === where.lang_slot.lang && d.slot === where.lang_slot.slot) ?? null,
      findMany: async ({ where }: any) => digests.filter((d) => d.lang === where.lang && d.state === where.state
        && (where.slot ? d.slot !== where.slot.not : d.messageId != null && d.sentAt >= where.sentAt.gte && due(d))).map((d) => ({ ...d })),
      create: async ({ data: { posts: nested, ...data } }: any) => {
        if (digests.some((d) => d.lang === data.lang && d.slot === data.slot)) throw dup();
        const items = nested?.create ?? [];
        if (items.some((i: any) => rows.some((r) => r.postId === i.postId && r.lang === i.lang))) throw dup();
        const d = { id: `d${digests.length}`, state: "SENDING", attempts: 1, messageId: null, nextAttemptAt: null, sentAt: null, hash: null, stamp: null, ...data };
        digests.push(d);
        items.forEach((i: any) => rows.push(newRow({ ...i, digestId: d.id })));
        return { id: d.id };
      },
      update: async ({ where, data }: any) => Object.assign(digests.find((d) => d.id === where.id), data),
      updateMany: async ({ where, data }: any) => {
        const m = digests.filter((d) => d.id === where.id && d.state === where.state && d.attempts === where.attempts);
        m.forEach((d) => Object.assign(d, data));
        return { count: m.length };
      },
      delete: async ({ where }: any) => {
        digests = digests.filter((d) => d.id !== where.id);
        rows = rows.filter((r) => r.digestId !== where.id);
      },
    },
  };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  go(START);
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "1:x");
  vi.stubEnv("TELEGRAM_NEWS_RU", "@ru");
  vi.stubEnv("TELEGRAM_NEWS_EN", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  posts = []; rows = []; digests = []; config = new Map(); calls = [];
  answer = ok;
  h.db = store();
  resetNewsState();
  setBotFetch((async (url: string, init: any) => {
    const method = url.split("/").pop()!;
    calls.push({ method, body: JSON.parse(init.body) });
    const a = answer(method);
    if (a instanceof Error) throw a;
    return a;
  }) as any);
  addPost("old", { insertedAt: new Date(START.getTime() - 60_000) });
  await publishNews(); // first run: the start point
  later(60_000);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  setBotFetch(null);
});

describe("sending", () => {
  it("waits for the slot, then sends one digest, the most important first", async () => {
    addPost("a"); addPost("b", { priority: 1 });
    addPost("tg", { origin: "TG" }); addPost("hidden", { published: false });
    await publishNews();
    expect(calls).toEqual([]);
    go(EVENING);
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toMatchObject({ chat_id: "@ru", link_preview_options: { url: "https://cdn/a.jpg", show_above_text: true } });
    const text: string = calls[0].body.text;
    expect(text).toContain("Покер за день");
    expect(text.indexOf("RU b")).toBeLessThan(text.indexOf("RU a"));
    expect(text).not.toMatch(/RU (old|tg|hidden)/);
    expect(digests[0]).toMatchObject({ slot: "2026-12-22-evening", state: "SENT", messageId: 101 });
    expect(rows.map((r) => [r.postId, r.position, r.state])).toEqual([["b", 0, "SENT"], ["a", 1, "SENT"]]);
  });

  it("sends nothing without news, also when a post appears later in the same slot", async () => {
    go(EVENING);
    await publishNews();
    addPost("a"); addPost("b");
    later(60_000);
    await publishNews();
    expect(calls).toEqual([]);
    go(MORNING);
    await publishNews();
    expect(sent()).toHaveLength(1);
  });

  it("holds a single news post once, then sends it even alone", async () => {
    addPost("a");
    go(EVENING);
    await publishNews();
    expect(calls).toEqual([]);
    go(MORNING);
    await publishNews();
    expect(sent()).toHaveLength(1);
    expect(calls[0].body.text).toContain("RU a");
  });

  it("does not repeat posts sent one by one before the digests", async () => {
    addPost("a"); addPost("b"); addPost("c");
    rows.push(newRow({ postId: "a", lang: "ru", chat: "@ru", state: "SENT", messageId: 5, sentAt: new Date(), postUpdatedAt: new Date() }));
    go(EVENING);
    await publishNews();
    expect(calls).toHaveLength(1);
    expect(calls[0].body.text).not.toContain("RU a");
  });

  it("EN goes by New York time, without untranslated and hideEn posts", async () => {
    vi.stubEnv("TELEGRAM_NEWS_RU", "");
    vi.stubEnv("TELEGRAM_NEWS_EN", "@en");
    await publishNews(); // start point of the EN channel
    later(1000);
    addPost("a"); addPost("b"); addPost("no", { hideEn: true }); addPost("raw", { textEn: null });
    go(new Date("2026-12-22T13:59:00Z")); // 08:59 in New York
    await publishNews();
    expect(calls).toEqual([]);
    go(new Date("2026-12-22T14:00:30Z"));
    await publishNews();
    expect(calls[0].body.chat_id).toBe("@en");
    expect(calls[0].body.text).toMatch(/EN a[\s\S]*EN b/);
    expect(calls[0].body.text).not.toMatch(/EN (no|raw)/);
  });

  it("retries a refusal, gives up after MAX_ATTEMPTS and leaves the news to the next digest", async () => {
    answer = () => fail(400, "Bad Request: something");
    addPost("a"); addPost("b");
    go(EVENING);
    for (let i = 0; i < MAX_ATTEMPTS + 2; i++) { await publishNews(); await publishNews(); later(RETRY_MS); }
    expect(sent()).toHaveLength(MAX_ATTEMPTS);
    expect(digests[0].state).toBe("FAILED");
    expect(rows).toEqual([]);
    answer = ok;
    go(MORNING);
    await publishNews();
    expect(digests[1]).toMatchObject({ slot: "2026-12-23-morning", state: "SENT" });
  });

  it("gives the news of a digest still in retry to the next slot", async () => {
    answer = () => fail(400, "Bad Request: something");
    addPost("a"); addPost("b");
    go(new Date(EVENING.getTime() + 179 * 60_000));
    await publishNews();
    answer = ok;
    go(MORNING);
    await publishNews();
    expect(digests.map((d) => d.state)).toEqual(["FAILED", "SENT"]);
    expect(rows).toHaveLength(2);
  });

  it("does not repeat a digest that got no answer, nor its news", async () => {
    answer = () => Object.assign(new Error("timeout"), { name: "TimeoutError" });
    addPost("a"); addPost("b");
    go(EVENING);
    await publishNews();
    answer = ok;
    later(60 * 60_000);
    await publishNews();
    go(MORNING);
    await publishNews();
    expect(sent()).toHaveLength(1);
  });

  it("spends nothing while the bot cannot post, and sends once it can", async () => {
    answer = () => fail(403, "Forbidden: bot is not a member of the channel chat");
    addPost("a"); addPost("b");
    go(EVENING);
    await publishNews();
    await publishNews();
    expect(sent()).toHaveLength(1);
    expect([digests, rows]).toEqual([[], []]);
    answer = ok;
    later(UNAVAILABLE_MS);
    await publishNews();
    expect(digests[0]).toMatchObject({ state: "SENT", attempts: 1 });
  });

  it("is off without a token", async () => {
    addPost("a"); addPost("b");
    vi.stubEnv("TELEGRAM_BOT_TOKEN", "");
    go(EVENING);
    await publishNews();
    expect(calls).toEqual([]);
  });
});

describe("after sending", () => {
  beforeEach(async () => {
    addPost("a"); addPost("b");
    go(EVENING);
    await publishNews();
    later(60_000);
  });

  it("repeats an edit once; a like (updatedAt only) changes nothing", async () => {
    edit("a", {});
    await publishNews();
    expect(calls).toHaveLength(1);
    later(1000);
    edit("a", { brief: "Новый абзац" });
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ method: "editMessageText", body: { chat_id: "@ru", message_id: 101 } });
    expect(calls[1].body.text).toContain("Новый абзац");
  });

  it("takes a hidden post out, and deletes the message when none is left", async () => {
    edit("a", { published: false });
    await publishNews();
    expect(calls[1].method).toBe("editMessageText");
    expect(calls[1].body.text).not.toContain("RU a");
    posts = posts.filter((p) => p.id !== "b");
    later(60_000);
    await publishNews();
    expect(calls[2]).toEqual({ method: "deleteMessage", body: { chat_id: "@ru", message_id: 101 } });
    expect(digests[0].state).toBe("DELETED");
  });

  it("leaves a digest deleted by hand alone", async () => {
    answer = () => fail(400, "Bad Request: message to edit not found");
    edit("a", { brief: "Новый" });
    await publishNews();
    later(RETRY_MS);
    edit("a", { brief: "Ещё" });
    await publishNews();
    expect(calls).toHaveLength(2);
    expect(digests[0].state).toBe("DELETED");
  });

  it("tries a failed edit again later", async () => {
    answer = () => fail(500, "oops");
    edit("a", { brief: "Новый" });
    await publishNews();
    await publishNews();
    expect(calls).toHaveLength(2);
    answer = ok;
    later(RETRY_MS);
    await publishNews();
    expect(calls).toHaveLength(3);
    expect(digests[0].nextAttemptAt).toBeNull();
  });

  it("still follows edits of the old one-post messages", async () => {
    addPost("solo", { insertedAt: new Date(START.getTime() - 1000) });
    rows.push(newRow({ postId: "solo", lang: "ru", chat: "@ru", state: "SENT", messageId: 7, sentAt: new Date(), postUpdatedAt: new Date(0), hash: "x" }));
    await publishNews();
    expect(calls[1]).toMatchObject({ method: "editMessageText", body: { message_id: 7 } });
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/tgNews/publish.test.ts`. Expected: FAIL (single posts are still sent).

- [ ] **Step 3: Implement in `publish.ts`.**

3a. Replace the header comment and the imports, and add `createHash`:

```ts
// api/src/lib/tgNews/publish.ts — «Новости» of the site → digests in our Telegram channels (design: docs/superpowers/specs/
// 2026-12-31-tg-news-digest-design.md). One pass per channel: repeat edits and removals, then send the digest that is due.
import { createHash } from "node:crypto";
import { prisma } from "../prisma";
import { NEWS_FEED_WHERE } from "../postDto";
import { telegramBotToken } from "../telegram/verify";
import type { Locale } from "../notify/texts";
import { deleteMessage, editMessage, sendMessage, type BotResult } from "./bot";
import { digestMessage, isReady, orderNews } from "./digest";
import { messageHash, newsMessage } from "./message";
import { dueSlot, type DigestPart } from "./slots";
```

3b. Delete `GAP_MS`. Set `MAX_AGE_MS`:

```ts
/** Older news is not news any more. Above 24 h: a single post waits for one more digest. */
export const MAX_AGE_MS = 36 * 60 * MIN;
```

3c. Add the new fields to `POST_SELECT`:

```ts
const POST_SELECT = {
  id: true, slug: true, title: true, titleEn: true, text: true, textEn: true, brief: true, briefEn: true, priority: true,
  mediaUrls: true, mediaHiddenEn: true, insertedAt: true, updatedAt: true,
} as const;
```

3d. In `sync` (the old one-post messages) rename the function to `syncPosts`, change its comment to `/** The one-post messages sent before the digests (2026-12) follow their posts until SYNC_MS runs out. */`, and add `digestId: null,` to the `where` of its `channelPost.findMany`. The rest stays.

3e. Delete `sendNext`. In its place:

```ts
type Head = { id: string; updatedAt: Date; published: boolean; hideEn: boolean };
const HEAD_SELECT = { id: true, updatedAt: true, published: true, hideEn: true } as const;
const isShown = (h: Head | undefined, lang: Locale): h is Head => !!h?.published && !(lang === "en" && h.hideEn);

/** Changes whenever a post of the digest is edited, hidden, shown or deleted. */
function stampOf(ids: string[], heads: Head[], lang: Locale): string {
  const byId = new Map(heads.map((h) => [h.id, h]));
  const parts = ids.map((id) => {
    const h = byId.get(id);
    return isShown(h, lang) ? `${id}:${h.updatedAt.getTime()}` : `${id}:-`;
  });
  return createHash("sha256").update(parts.join("|")).digest("hex");
}

/** The digest of these posts as the site shows them now. */
async function buildDigest(ids: string[], lang: Locale, part: DigestPart) {
  const posts = await prisma.post.findMany({ where: { id: { in: ids } }, select: { ...POST_SELECT, ...HEAD_SELECT } });
  const byId = new Map(posts.map((p) => [p.id, p]));
  const shown = ids.flatMap((id) => {
    const p = byId.get(id);
    return p && isShown(p, lang) && isReady(p, lang) ? [p] : [];
  });
  return { message: digestMessage(shown, lang, part), stamp: stampOf(ids, posts, lang) };
}

const partOf = (slot: string): DigestPart => (slot.endsWith("-morning") ? "morning" : "evening");
const postIds = async (digestId: string): Promise<string[]> =>
  (await prisma.channelPost.findMany({ where: { digestId }, orderBy: { position: "asc" }, select: { postId: true } })).map((r) => r.postId);

/** Repeats edits of the site in the sent digests; one without any news left is removed. */
async function syncDigests(token: string, c: NewsChannel, now: Date): Promise<void> {
  const digests = await prisma.channelDigest.findMany({
    where: {
      lang: c.lang, state: "SENT", messageId: { not: null }, sentAt: { gte: new Date(now.getTime() - SYNC_MS) },
      OR: [{ nextAttemptAt: null }, { nextAttemptAt: { lte: now } }],
    },
    select: { id: true, slot: true, chat: true, messageId: true, hash: true, stamp: true },
  });
  let calls = 0;
  for (const d of digests) {
    if (calls >= SYNC_BATCH) return;
    const ids = await postIds(d.id);
    const heads = await prisma.post.findMany({ where: { id: { in: ids } }, select: HEAD_SELECT });
    if (stampOf(ids, heads, c.lang) === d.stamp) continue;
    const where = { id: d.id };
    const { message, stamp } = await buildDigest(ids, c.lang, partOf(d.slot));
    const hash = message && messageHash(message);
    if (hash && hash === d.hash) {
      await prisma.channelDigest.update({ where, data: { stamp } });
      continue;
    }
    calls++;
    const result: BotResult = message ? await editMessage(token, d.chat, d.messageId!, message) : await deleteMessage(token, d.chat, d.messageId!);
    if (result.status === "ok") {
      await prisma.channelDigest.update({ where, data: message ? { hash, stamp, nextAttemptAt: null } : { state: "DELETED", nextAttemptAt: null } });
    } else if (result.status === "gone") await prisma.channelDigest.update({ where, data: { state: "DELETED" } });
    else {
      // repeating an edit or a removal is harmless, so «no answer» is retried too
      console.warn(`[tg-news] ${d.chat}/${d.messageId}: ${result.error}`);
      const wait = result.status === "error" ? Math.max(RETRY_MS, result.retryAfterMs) : RETRY_MS;
      await prisma.channelDigest.update({ where, data: { nextAttemptAt: new Date(now.getTime() + wait) } });
    }
  }
}

const isUniqueViolation = (e: unknown) => (e as { code?: string })?.code === "P2002";

/** The digest will not go out: its news is free for the next one. */
async function giveUp(id: string, state: "FAILED" | "SKIPPED"): Promise<void> {
  await prisma.channelPost.deleteMany({ where: { digestId: id } });
  await prisma.channelDigest.update({ where: { id }, data: { state } });
}

/** News not yet in the channel, most important first. */
async function waitingNews(c: NewsChannel, since: Date, now: Date) {
  const posts = await prisma.post.findMany({
    where: {
      ...NEWS_FEED_WHERE, published: true, ...(c.lang === "en" ? { hideEn: false } : {}),
      // insertedAt: createdAt may be the source's date
      insertedAt: { gte: new Date(Math.max(since.getTime(), now.getTime() - MAX_AGE_MS)) },
    },
    select: { ...POST_SELECT, ...HEAD_SELECT },
  });
  const rows = await prisma.channelPost.findMany({ where: { lang: c.lang, postId: { in: posts.map((p) => p.id) } }, select: { postId: true } });
  const taken = new Set(rows.map((r) => r.postId));
  return orderNews(posts.filter((p) => !taken.has(p.id) && isReady(p, c.lang)));
}

/** Sends the digest of the current slot, once. */
async function sendDigest(token: string, c: NewsChannel, now: Date): Promise<void> {
  const since = await startedAt(c.lang, now);
  const slot = dueSlot(c.lang, now);
  if (!slot) return;
  // a digest whose retries ran out of its slot
  const stale = await prisma.channelDigest.findMany({ where: { lang: c.lang, state: "RETRY", slot: { not: slot.key } }, select: { id: true } });
  for (const d of stale) await giveUp(d.id, "FAILED");

  const row = await prisma.channelDigest.findUnique({
    where: { lang_slot: { lang: c.lang, slot: slot.key } },
    select: { id: true, state: true, attempts: true, nextAttemptAt: true },
  });
  if (row && !(row.state === "RETRY" && (!row.nextAttemptAt || row.nextAttemptAt <= now))) return;

  // claimed before the request: another instance cannot send the same digest
  let id: string;
  let built: Awaited<ReturnType<typeof buildDigest>>;
  const attempts = (row?.attempts ?? 0) + 1;
  if (row) {
    const claimed = await prisma.channelDigest.updateMany({
      where: { id: row.id, state: "RETRY", attempts: row.attempts },
      data: { state: "SENDING", attempts, chat: c.chat },
    });
    if (!claimed.count) return;
    id = row.id;
    built = await buildDigest(await postIds(id), c.lang, slot.part);
  } else {
    const news = await waitingNews(c, since, now);
    // a single post waits for one more digest
    const alone = news.length === 1 && news[0].insertedAt > slot.previous;
    const message = alone ? null : digestMessage(news, c.lang, slot.part);
    const ids = message ? news.slice(0, message.used).map((p) => p.id) : [];
    built = { message, stamp: stampOf(ids, news, c.lang) };
    try {
      id = (await prisma.channelDigest.create({
        data: {
          lang: c.lang, slot: slot.key, chat: c.chat, state: message ? "SENDING" : "SKIPPED",
          posts: { create: ids.map((postId, position) => ({ postId, position, lang: c.lang, chat: c.chat })) },
        },
        select: { id: true },
      })).id;
    } catch (e) {
      if (isUniqueViolation(e)) return;
      throw e;
    }
    if (!message) return;
  }
  const { message, stamp } = built;
  if (!message) return giveUp(id, "SKIPPED"); // every post was hidden before the retry

  const result = await sendMessage(token, c.chat, message);
  const where = { id };
  if (result.status === "ok") {
    const sentAt = new Date();
    await prisma.channelDigest.update({ where, data: { state: "SENT", messageId: result.messageId, sentAt, hash: messageHash(message), stamp, nextAttemptAt: null } });
    await prisma.channelPost.updateMany({ where: { digestId: id }, data: { state: "SENT", sentAt } });
  } else if (result.status === "unavailable") {
    // the channel's problem, not the digest's: this attempt does not count
    if (row) await prisma.channelDigest.update({ where, data: { state: "RETRY", attempts: row.attempts } });
    else await prisma.channelDigest.delete({ where }); // its ChannelPost rows go with it (cascade)
    unavailable(c, result.error);
  } else if (result.status === "error") {
    console.warn(`[tg-news] ${c.chat} digest ${slot.key}, attempt ${attempts}: ${result.error}`);
    if (attempts >= MAX_ATTEMPTS) await giveUp(id, "FAILED");
    else await prisma.channelDigest.update({ where, data: { state: "RETRY", nextAttemptAt: new Date(now.getTime() + Math.max(RETRY_MS, result.retryAfterMs)) } });
  } else {
    // stays SENDING: sending again could put the digest into the channel twice
    const error = result.status === "unknown" ? result.error : result.status;
    console.error(`[tg-news] ${c.chat} digest ${slot.key}: no answer, not repeated — check the channel: ${error}`);
  }
}
```

3f. In `publishNews` change the steps to `[syncPosts, syncDigests, sendDigest]`. In `api/src/jobs/tg-news-cron.ts` change the header comment to `// api/src/jobs/tg-news-cron.ts — every minute: digests of the site's news → our Telegram channels (lib/tgNews/publish.ts).`

- [ ] **Step 4:** Run `npx vitest run src/lib/tgNews && npx tsc --noEmit && npm test`. Expected: all PASS, no type errors.
- [ ] **Step 5: Commit** `git add api/src && git commit -m "feat(api): two news digests a day instead of a message per post"`

---

### Task 6: Preview script for a test channel

> Skipped, with steps 2 and 4 of Task 9: owner decision 2026-12-31, straight to the main channels.

**Files:**
- Create: `api/scripts/tg-digest-preview.ts`

- [ ] **Step 1: Write it**

```ts
// Sends a digest of the latest news from DATABASE_URL to a TEST chat; writes nothing to the db.
// npx ts-node --transpile-only scripts/tg-digest-preview.ts <@channel|-100id> <ru|en> <morning|evening> [count=6]
import "dotenv/config";
import { prisma } from "../src/lib/prisma";
import { NEWS_FEED_WHERE } from "../src/lib/postDto";
import { sendMessage } from "../src/lib/tgNews/bot";
import { digestMessage, isReady, orderNews } from "../src/lib/tgNews/digest";
import { telegramBotToken } from "../src/lib/telegram/verify";

async function main() {
  const [chat, lang, part, count] = process.argv.slice(2);
  if (!chat || (lang !== "ru" && lang !== "en") || (part !== "morning" && part !== "evening")) throw new Error("usage: <chat> <ru|en> <morning|evening> [count]");
  if (/^@pokerloop(_ru)?$/i.test(chat)) throw new Error("this is a live channel: use a test one");
  const token = telegramBotToken();
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const posts = await prisma.post.findMany({
    where: { ...NEWS_FEED_WHERE, published: true, ...(lang === "en" ? { hideEn: false } : {}) },
    orderBy: { insertedAt: "desc" },
    take: Number(count ?? 6),
  });
  const message = digestMessage(orderNews(posts.filter((p) => isReady(p, lang))), lang, part);
  if (!message) throw new Error("no news in this db");
  console.log(message.html, "\n", await sendMessage(token, chat, message));
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => prisma.$disconnect());
```

- [ ] **Step 2:** Run `npx ts-node --transpile-only scripts/tg-digest-preview.ts @pokerloop ru morning`. Expected: `this is a live channel: use a test one`, nothing sent.
- [ ] **Step 3: Commit** `git add api/scripts && git commit -m "chore(api): preview a news digest in a test channel"`

---

### Task 7: Newsroom card fields

**Files:**
- Modify: `parser/src/newsroom/card.ts`, `validate.ts`, `admin.ts`, `cards.ts`, `publish.ts`, `cli.ts`
- Test: `parser/src/newsroom/card.test.ts`, `validate.test.ts`, `publish.test.ts`

- [ ] **Step 1: Failing tests.** `card.test.ts` (import `cardFromPage`, `cardPropsPatch` if missing):

```ts
describe("digest paragraph", () => {
  it("is read from and written to Notion", () => {
    const text = (s: string) => ({ rich_text: [{ plain_text: s }] });
    const card = cardFromPage({ id: "1", properties: { Brief: text("Абзац."), BriefEn: text("Paragraph.") } });
    expect(card).toMatchObject({ brief: "Абзац.", briefEn: "Paragraph." });
    expect(cardPropsPatch({ brief: "Новый.", briefEn: null })).toEqual({
      Brief: { rich_text: [{ type: "text", text: { content: "Новый." } }] }, BriefEn: { rich_text: [] },
    });
  });
});
```

`validate.test.ts`:

```ts
describe("brief", () => {
  it("is one paragraph of at most 300 characters", () => {
    expect(validateUpdate({ brief: " Абзац. ", briefEn: null })).toEqual({ brief: "Абзац.", briefEn: null });
    expect(() => validateUpdate({ brief: "a".repeat(301) })).toThrow("brief must be at most 300");
    expect(() => validateUpdate({ briefEn: "a\nb" })).toThrow("briefEn is one paragraph");
    expect(() => validateUpdate({ brief: 1 })).toThrow("brief must be a string or null");
  });
});
```

`publish.test.ts`: in «maps a WEB card» add `priority: 4,` to the expected object, and add to `describe("buildPostPayload")`:

```ts
  it("sends the digest paragraph of a WEB card, and leaves an empty one out", () => {
    expect(buildPostPayload({ ...web, card: { ...baseCard, brief: "Абзац.", briefEn: "Paragraph." } })).toMatchObject({ brief: "Абзац.", briefEn: "Paragraph.", priority: 4 });
    const p = buildPostPayload({ ...web, card: { ...baseCard, brief: null, briefEn: null, priority: null } });
    expect(Object.keys(p)).not.toEqual(expect.arrayContaining(["brief"]));
    expect(Object.keys(p)).not.toEqual(expect.arrayContaining(["priority"]));
  });
```

Add `brief: null, briefEn: null,` to `baseCard` there and to any other `Card` fixture `tsc` reports.

- [ ] **Step 2:** Run in `parser/`: `npx vitest run src/newsroom/card.test.ts src/newsroom/validate.test.ts src/newsroom/publish.test.ts`. Expected: the new tests FAIL.

- [ ] **Step 3: Implement**

`card.ts`:
- `P`: `brief: "Brief", briefEn: "BriefEn",`
- `Card`, after `titleEn`: 
```ts
  /** The news in one short paragraph for the Telegram digest (newsroom/guides/tone.md «Абзац для сводки»); web/data cards. */
  brief: string | null;
  briefEn: string | null;
```
- `CardProps` Pick list: add `"brief" | "briefEn" |`
- `cardFromPage`, after `titleEn`: `brief: textOrNull(props[P.brief]), briefEn: textOrNull(props[P.briefEn]),`
- `cardPropsPatch`, after `titleEn`:
```ts
  if (patch.brief !== undefined) out[P.brief] = rt(patch.brief);
  if (patch.briefEn !== undefined) out[P.briefEn] = rt(patch.briefEn);
```

`validate.ts`: add `"brief", "briefEn",` to `UPDATE_KEYS`; add `/** Same limit as the API's BRIEF_MAX (api/src/lib/agentPost.ts). */ export const BRIEF_MAX = 300;`; add both names to the `strOrNull` loop with `titleEn`; after that loop:

```ts
  for (const k of ["brief", "briefEn"]) {
    if (typeof o[k] !== "string") continue;
    o[k] = o[k].trim();
    if (o[k].length > BRIEF_MAX) throw new Error(`${k} must be at most ${BRIEF_MAX} characters (got ${o[k].length}); shorten it`);
    if (/\n/.test(o[k])) throw new Error(`${k} is one paragraph, without line breaks`);
  }
```

`admin.ts` `DESK_PROPERTIES`: `[P.brief]: { rich_text: {} }, [P.briefEn]: { rich_text: {} },`

`cards.ts` `OPTIONAL_PROPS`: put `P.briefEn, P.brief` at the end (the name match has word borders, so `Brief` does not match `BriefEn`).

`publish.ts`, in the WEB/DATA `return` of `postBody`, after `titleEn: card.titleEn,`:

```ts
    // an empty field is left out: a republish keeps what a later `posts edit` wrote on the post
    ...(card.brief ? { brief: card.brief } : {}),
    ...(card.briefEn ? { briefEn: card.briefEn } : {}),
    ...(card.priority != null ? { priority: card.priority } : {}),
```

`cli.ts` help: in the `posts edit` line change `textEn?,` to `textEn?,brief?,briefEn?,` and append to its explanation `; brief/briefEn: the paragraph for the Telegram digest, tone.md «Абзац для сводки»`. In the `cards update` help, add `brief`, `briefEn` where its keys are listed, if they are.

- [ ] **Step 4:** Run `npx tsc --noEmit && npm test` in `parser/`. Expected: PASS.
- [ ] **Step 5: Commit** `git add parser/src && git commit -m "feat(newsroom): cards carry a paragraph for the Telegram digest"`

---

### Task 8: Rule and agent steps

**Files:**
- Modify: `newsroom/guides/tone.md`, `.claude/agents/writer.md`, `translator.md`, `publisher.md`, `proofreader.md`, `ops/README.md`

- [ ] **Step 1: The rule.** `tone.md`, after the section «### Заголовки (web/data)»:

```markdown
### Абзац для сводки (web/data)
Поля `brief` (RU) и `briefEn` (EN): новость коротким абзацем для утренней и вечерней сводки в Telegram. Решение владельца, 2026-12-31.
- 2–3 предложения, до 300 символов, без переносов строк.
- Что случилось и почему это важно. Заголовок стоит прямо над абзацем: не повторяй его, а дополняй.
- Только факты из текста поста, те же имена, суммы и термины. Правила «Скандалы» действуют и здесь.
- Без интриги («узнайте, кто…») и без «подробнее по ссылке»: ссылку «Читать →» ставит сайт.
- Пример. Заголовок: «WPT Global заморозил около 9 300 аккаунтов». Абзац: «Рум подозревает их в использовании ботов или ИИ-подсказок. Около $600 000 вернут тем, кто играл с ними за одними столами, а подробный список выплат обещают опубликовать в ближайшее время.»
```

- [ ] **Step 2: Writer.** In step 4's JSON, after `"ru":"<текст, абзацы через пустую строку>",` insert `"brief":"<абзац для сводки>",`. Add a bullet under step 4:

```markdown
   - `brief` — по tone.md «Абзац для сводки». Переписал текст после возврата — перепиши и `brief`.
```

- [ ] **Step 3: Translator.** The web/data line of step 4 becomes:

```markdown
   - web/data: `{"status":"translated","titleEn":"<заголовок EN>","en":"<текст EN>","briefEn":"<перевод card.brief>"}` — `briefEn` по tone.md «Абзац для сводки» (до 300 символов); `brief` в карточке пуст → `briefEn` не пиши
```

- [ ] **Step 4: Publisher.** After the checklist line «Есть RU и EN; для web/data ещё title и titleEn.»:

```markdown
   - [ ] Абзац для сводки (web/data): `brief` и `briefEn` есть и отвечают tone.md «Абзац для сводки», факты совпадают с текстом. Пуст или неверен — напиши или исправь сам по тексту поста тем же update; карточку из-за него не возвращай.
```

- [ ] **Step 5: Proofreader.** In step 2 add `brief, briefEn` to the field list in brackets and this bullet:

```markdown
   - абзац для сводки (`brief`, `briefEn`; только WEB/DATA) — tone.md «Абзац для сводки»; поправил факт или имя в тексте — поправь и в абзаце. У старых постов он пуст — не дописывай;
```

In step 3 the allowed fields become `title, titleEn, text, textEn, brief, briefEn, mainPlayerSlug, playerSlugs`.

- [ ] **Step 6: ops/README.md.** Next to the line on `nr-admin notion setup` for `Headline` (about line 285), in the same list:

```markdown
- `Brief`, `BriefEn` (текст) — абзац новости для сводки в Telegram (09:00 и 19:00: RU — Москва, EN — Нью-Йорк). Добавить: `nr-admin notion setup`. На сайт уходит как Post.brief/briefEn. Правило — `newsroom/guides/tone.md` «Абзац для сводки».
```

- [ ] **Step 7:** Run in `parser/`: `npx vitest run src/newsroom/rules-lint.test.ts src/newsroom/preamble.test.ts`. Expected: PASS.
- [ ] **Step 8: Commit** `git add newsroom .claude ops/README.md && git commit -m "docs(newsroom): agents write a paragraph for the Telegram digest"`

---

### Task 9: Check and rollout

Steps marked **owner** need the owner's OK or action.

- [ ] **Step 1: Full check.** `npx tsc --noEmit && npm test` in `api/` and in `parser/`. Expected: PASS.
- [ ] **Step 2 (owner): Test channel.** The owner creates a private channel and adds the news bot as an admin. With the local db holding news, run `npx ts-node --transpile-only scripts/tg-digest-preview.ts <channel id> ru morning` and the same with `en evening`. The owner looks at both on a phone.
- [ ] **Step 3 (owner): Notion.** `parser/bin/nr-admin notion setup --plan`, then `parser/bin/nr-admin notion setup`: first the test database, then prod with `DOTENV_CONFIG_PATH=.env.prod.local`. Expected plan: only `Brief` and `BriefEn` are added. Safe before the merge: the old code ignores them.
- [ ] **Step 4 (owner): Local newsroom.** One card on `--target local` from writer to publish. Expected: the local post has `brief`, `briefEn` and `priority`.
- [ ] **Step 5 (owner): PR and merge.** Push, open the PR. Check that a fresh db backup exists before the deploy, merge, deploy per `ops/DEPLOY.md`. The migration runs in the api entrypoint. From here single posts stop.
- [ ] **Step 6 (owner): Main working copy.** `git pull` there, so that the scheduled runs write the paragraphs. `tone.md` has uncommitted owner edits: the pull stops on it until the owner commits or stashes them.
- [ ] **Step 7: First digests.** After 09:00 or 19:00 Moscow and New York time look at t.me/s/pokerloop_ru and t.me/s/pokerloop, and at the api log for `[tg-news]`. Posts published before the merge have no paragraph and show a title and link: expected for the first digest.

**Rollback:** redeploy the previous api image. It ignores the new tables and columns, and posts already in a digest have a `ChannelPost` row, so they are not sent again one by one.
