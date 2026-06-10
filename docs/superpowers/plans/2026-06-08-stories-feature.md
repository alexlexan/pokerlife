# Stories Feature Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Download Telegram video circles (кружочки) from player channels, upload to S3, and display them as an Instagram Stories-style section on the homepage.

**Architecture:** Single TG polling loop routes messages by type — `video_note` goes to Stories pipeline (S3 → `/stories/sync`), everything else continues through existing Notion flow. A new `Story` Prisma model holds the data. The frontend renders a horizontal scrollable row of circular thumbnails with a fullscreen viewer.

**Tech Stack:** `@aws-sdk/client-s3` (S3 upload), Prisma 7 (Story model), Express 5 (API routes), TanStack Query (frontend data fetching), Next.js 16 App Router (client components)

---

## File Map

**Create:**
- `api/src/routes/stories.ts` — `GET /stories` + `POST /stories/sync`
- `parser/src/stories/uploader.ts` — S3 upload logic
- `parser/src/stories/sync.ts` — POST to API /stories/sync
- `web/src/hooks/use-stories.ts` — TanStack Query hook
- `web/src/components/stories/story-circle.tsx` — circular thumbnail button
- `web/src/components/stories/story-viewer.tsx` — fullscreen video overlay
- `web/src/components/stories/stories-section.tsx` — container with skeleton

**Modify:**
- `api/prisma/schema.prisma` — add Story model + Player.stories relation
- `api/src/index.ts` — register stories router
- `parser/src/telegram/channel.ts` — detect video_note, add `isVideoNote`/`rawBuffer`/`duration` to TgMessage
- `parser/src/index.ts` — route video_notes to stories handler
- `web/src/types/api.ts` — add Story interface
- `web/src/app/[locale]/page.tsx` — add StoriesSection
- `.env.example` — add S3 vars

---

## Task 1: Add Story model to Prisma schema

**Files:**
- Modify: `api/prisma/schema.prisma`

- [ ] **Step 1: Add Story model and Player relation**

In `api/prisma/schema.prisma`, add the Story model and update the Player model:

```prisma
// Add stories relation to Player model (after the streams Stream[] line):
stories  Story[]

// Add this new model at the end of the file:
model Story {
  id                String   @id @default(cuid())
  tgMessageId       String
  tgChannelUsername String
  playerId          String?
  player            Player?  @relation(fields: [playerId], references: [id], onDelete: SetNull)
  s3Url             String
  duration          Int?
  date              DateTime
  createdAt         DateTime @default(now())

  @@unique([tgChannelUsername, tgMessageId])
  @@index([date])
}
```

- [ ] **Step 2: Run migration**

```bash
cd api && npx prisma migrate dev --name add-story
```

Expected: Migration created and applied. Prisma client regenerated in `src/generated/prisma/`.

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd api && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
cd api && git add prisma/schema.prisma prisma/migrations
git commit -m "feat: add Story model to Prisma schema"
```

---

## Task 2: Create API stories routes

**Files:**
- Create: `api/src/routes/stories.ts`

- [ ] **Step 1: Create the route file**

Create `api/src/routes/stories.ts`:

```typescript
import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  const secret = req.headers["x-sync-secret"];
  if (!secret || secret !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// POST /stories/sync — called by parser
router.post("/sync", requireSyncSecret, async (req: Request, res: Response) => {
  const { tgMessageId, tgChannelUsername, s3Url, duration, date } = req.body as {
    tgMessageId: string;
    tgChannelUsername: string;
    s3Url: string;
    duration: number | null;
    date: string;
  };

  if (!tgMessageId || !tgChannelUsername || !s3Url || !date) {
    res.status(400).json({ error: "tgMessageId, tgChannelUsername, s3Url, date required" });
    return;
  }

  const player = await prisma.player.findFirst({
    where: { tgChannel: tgChannelUsername },
  });

  try {
    const story = await prisma.story.upsert({
      where: {
        tgChannelUsername_tgMessageId: { tgChannelUsername, tgMessageId },
      },
      create: {
        tgMessageId,
        tgChannelUsername,
        playerId: player?.id ?? null,
        s3Url,
        duration: duration ?? null,
        date: new Date(date),
      },
      update: { s3Url },
    });

    res.json({ ok: true, id: story.id });
  } catch (err) {
    console.error("[stories] Error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /stories?limit=30&cursor=
router.get("/", async (req: Request, res: Response) => {
  try {
    const { limit = "30", cursor } = req.query;

    const stories = await prisma.story.findMany({
      orderBy: { date: "desc" },
      take: Math.min(Number(limit), 100),
      ...(cursor ? { skip: 1, cursor: { id: cursor as string } } : {}),
      include: {
        player: {
          select: { slug: true, nameEn: true, nameRu: true, photoUrl: true },
        },
      },
    });

    res.json(stories);
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
```

- [ ] **Step 2: Register the router in `api/src/index.ts`**

Add import and registration. The full updated `api/src/index.ts`:

```typescript
import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";

import playersRouter from "./routes/players";
import postsRouter from "./routes/posts";
import eventsRouter from "./routes/events";
import streamsRouter from "./routes/streams";
import syncRouter from "./routes/sync";
import storiesRouter from "./routes/stories";

const app = express();
const PORT = process.env.PORT ?? 4000;

app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:3000" }));
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/players", playersRouter);
app.use("/posts", postsRouter);
app.use("/events", eventsRouter);
app.use("/streams", streamsRouter);
app.use("/posts/sync", syncRouter);
app.use("/stories", storiesRouter);

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd api && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
cd api && git add src/routes/stories.ts src/index.ts
git commit -m "feat: add GET /stories and POST /stories/sync API endpoints"
```

---

## Task 3: Install S3 SDK in parser

**Files:**
- Modify: `parser/package.json` (via npm install)

- [ ] **Step 1: Install `@aws-sdk/client-s3`**

```bash
cd parser && npm install @aws-sdk/client-s3
```

Expected: Package added to `parser/package.json` dependencies.

- [ ] **Step 2: Commit**

```bash
cd parser && git add package.json package-lock.json
git commit -m "feat: install @aws-sdk/client-s3 for Stories S3 upload"
```

---

## Task 4: Create S3 uploader

**Files:**
- Create: `parser/src/stories/uploader.ts`

- [ ] **Step 1: Create `parser/src/stories/uploader.ts`**

```typescript
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
  },
  forcePathStyle: true, // required for S3-compatible (non-AWS) storage
});

/**
 * Uploads a video note buffer to S3 and returns the public URL.
 * Key pattern: stories/{channelUsername}/{messageId}.mp4
 */
export async function uploadVideoNote(
  buffer: Buffer,
  channelUsername: string,
  messageId: string
): Promise<string> {
  const key = `stories/${channelUsername}/${messageId}.mp4`;

  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      Body: buffer,
      ContentType: "video/mp4",
    })
  );

  return `${process.env.S3_PUBLIC_URL}/${key}`;
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd parser && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd parser && git add src/stories/uploader.ts
git commit -m "feat: add S3 uploader for video notes"
```

---

## Task 5: Create stories sync client

**Files:**
- Create: `parser/src/stories/sync.ts`

- [ ] **Step 1: Create `parser/src/stories/sync.ts`**

```typescript
import axios from "axios";

interface StorySyncData {
  tgMessageId: string;
  tgChannelUsername: string;
  s3Url: string;
  duration?: number;
  date: Date;
}

/**
 * POSTs a story to the API /stories/sync endpoint.
 * Idempotent — safe to call multiple times for the same message.
 */
export async function syncStory(data: StorySyncData): Promise<void> {
  const apiUrl = process.env.API_URL ?? "http://localhost:4000";

  await axios.post(
    `${apiUrl}/stories/sync`,
    {
      tgMessageId: data.tgMessageId,
      tgChannelUsername: data.tgChannelUsername,
      s3Url: data.s3Url,
      duration: data.duration ?? null,
      date: data.date.toISOString(),
    },
    {
      headers: { "x-sync-secret": process.env.SYNC_SECRET },
    }
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd parser && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd parser && git add src/stories/sync.ts
git commit -m "feat: add stories sync client for parser"
```

---

## Task 6: Add video note detection to Telegram channel fetcher

**Files:**
- Modify: `parser/src/telegram/channel.ts`

- [ ] **Step 1: Update `TgMessage` interface and add detection helpers**

Replace the content of `parser/src/telegram/channel.ts` with:

```typescript
import { TelegramClient } from "telegram";
import { Api } from "telegram";
import * as fs from "fs";
import * as path from "path";
import { transcribeFile, isAudioVideo } from "../transcribe";

const MEDIA_DIR = path.join(process.cwd(), "media");

export interface TgMessage {
  id: string;
  channelId: string;
  text: string;
  transcription?: string;
  mediaUrls: string[];
  date: Date;
  isVideoNote: boolean;
  rawBuffer?: Buffer;   // populated only for video notes (not saved to disk)
  duration?: number;    // seconds, populated for video notes
}

/**
 * Fetches recent messages from a public channel.
 * @param channelUsername e.g. "sadsadsky11"
 * @param limit how many messages to fetch (default 50)
 * @param minId fetch only messages after this ID (for incremental sync)
 */
export async function fetchChannelMessages(
  client: TelegramClient,
  channelUsername: string,
  limit = 50,
  minId = 0
): Promise<TgMessage[]> {
  const entity = await client.getEntity(channelUsername);
  const channelId = String((entity as any).id);

  const messages = await client.getMessages(entity, {
    limit,
    minId,
  });

  const result: TgMessage[] = [];

  console.log(`[tg] Fetched ${messages.length} messages from @${channelUsername}, processing...`);

  for (const msg of messages) {
    if (!msg.message && !msg.media) continue;

    console.log(`[tg] Processing msg #${msg.id}${msg.media ? " (has media)" : ""}`);

    const isVNote = isVideoNoteMsg(msg);

    if (isVNote) {
      // Download to buffer only — do NOT save to disk, will be uploaded to S3
      let rawBuffer: Buffer | undefined;
      let duration: number | undefined;

      try {
        const buffer = (await client.downloadMedia(msg.media!, {})) as Buffer;
        if (buffer) {
          rawBuffer = buffer;
          duration = getVideoNoteDuration(msg);
        }
      } catch (err) {
        console.error(`[tg] Failed to download video note #${msg.id}:`, err);
      }

      result.push({
        id: String(msg.id),
        channelId,
        text: msg.message ?? "",
        mediaUrls: [],
        date: new Date(msg.date * 1000),
        isVideoNote: true,
        rawBuffer,
        duration,
      });
    } else {
      const { mediaUrls, transcription } = await downloadMedia(client, msg, channelUsername);

      result.push({
        id: String(msg.id),
        channelId,
        text: msg.message ?? "",
        transcription,
        mediaUrls,
        date: new Date(msg.date * 1000),
        isVideoNote: false,
      });
    }
  }

  return result.reverse(); // oldest first
}

function isVideoNoteMsg(msg: Api.Message): boolean {
  if (!msg.media || !(msg.media instanceof Api.MessageMediaDocument)) return false;
  const doc = msg.media.document;
  if (!doc || !(doc instanceof Api.Document)) return false;
  return doc.attributes.some(
    (attr) => attr instanceof Api.DocumentAttributeVideo && attr.roundMessage
  );
}

function getVideoNoteDuration(msg: Api.Message): number | undefined {
  if (!msg.media || !(msg.media instanceof Api.MessageMediaDocument)) return undefined;
  const doc = msg.media.document;
  if (!doc || !(doc instanceof Api.Document)) return undefined;
  const videoAttr = doc.attributes.find(
    (attr) => attr instanceof Api.DocumentAttributeVideo
  ) as Api.DocumentAttributeVideo | undefined;
  if (videoAttr?.duration === undefined) return undefined;
  return Math.round(videoAttr.duration);
}

async function downloadMedia(
  client: TelegramClient,
  msg: Api.Message,
  channelUsername: string
): Promise<{ mediaUrls: string[]; transcription?: string }> {
  if (!msg.media) return { mediaUrls: [] };

  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }

  const fileName = `${channelUsername}_${msg.id}`;

  try {
    const buffer = (await client.downloadMedia(msg.media, {})) as Buffer;
    if (!buffer) return { mediaUrls: [] };

    const ext = detectExtension(buffer);
    const filePath = path.join(MEDIA_DIR, `${fileName}${ext}`);
    fs.writeFileSync(filePath, buffer);

    const mediaUrl = `/media/${fileName}${ext}`;
    console.log(`[tg] Saved media: ${mediaUrl}`);

    let transcription: string | undefined;
    if (isAudioVideo(ext)) {
      const result = await transcribeFile(filePath);
      if (result) transcription = result;
    }

    return { mediaUrls: [mediaUrl], transcription };
  } catch (err) {
    console.error(`[tg] Failed to download media for msg #${msg.id}:`, err);
    return { mediaUrls: [] };
  }
}

function detectExtension(buf: Buffer): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return ".jpg";
  if (buf[0] === 0x89 && buf[1] === 0x50) return ".png";
  if (buf[0] === 0x47 && buf[1] === 0x49) return ".gif";
  if (buf[4] === 0x66 && buf[5] === 0x74) return ".mp4";
  // ogg/opus voice messages
  if (buf[0] === 0x4f && buf[1] === 0x67) return ".ogg";
  return ".bin";
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd parser && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd parser && git add src/telegram/channel.ts
git commit -m "feat: detect video_note messages in Telegram channel fetcher"
```

---

## Task 7: Add stories routing to parser main loop

**Files:**
- Modify: `parser/src/index.ts`

- [ ] **Step 1: Update `parser/src/index.ts`**

Replace the content of `parser/src/index.ts` with:

```typescript
import "dotenv/config";
import { getTelegramClient, disconnectTelegram } from "./telegram/client";
import { fetchChannelMessages, TgMessage } from "./telegram/channel";
import { createNotionPost } from "./notion/client";
import { syncNotionToDB } from "./sync/notion-to-db";
import { startScraperScheduler } from "./scraper/scheduler";
import { uploadVideoNote } from "./stories/uploader";
import { syncStory } from "./stories/sync";
import * as fs from "fs";

// Tracks the last processed message ID per channel
const STATE_FILE = "state.json";

interface State {
  [channelUsername: string]: number; // last message ID
}

function loadState(): State {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, "utf-8"));
  } catch {
    return {};
  }
}

function saveState(state: State) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

// Channels to monitor — add more here later
const CHANNELS: Array<{ username: string; playerSlug?: string }> = [
  { username: "sadsadsky11", playerSlug: undefined },
];

const TG_POLL_INTERVAL = 5 * 60 * 1000;  // 5 minutes
const NOTION_POLL_INTERVAL = 5 * 60 * 1000; // 5 minutes

async function handleStory(msg: TgMessage, channelUsername: string): Promise<void> {
  if (!msg.rawBuffer) {
    console.warn(`[stories] No buffer for video note #${msg.id}, skipping`);
    return;
  }
  try {
    console.log(`[stories] Uploading video note #${msg.id} from @${channelUsername}`);
    const s3Url = await uploadVideoNote(msg.rawBuffer, channelUsername, msg.id);
    await syncStory({
      tgMessageId: msg.id,
      tgChannelUsername: channelUsername,
      s3Url,
      duration: msg.duration,
      date: msg.date,
    });
    console.log(`[stories] Synced story #${msg.id}: ${s3Url}`);
  } catch (err) {
    console.error(`[stories] Error handling story #${msg.id}:`, err);
  }
}

async function pollTelegram() {
  const state = loadState();

  let client;
  try {
    client = await getTelegramClient();
  } catch (err) {
    console.error("[tg] Failed to connect:", err);
    return;
  }

  for (const { username, playerSlug } of CHANNELS) {
    const minId = state[username] ?? 0;

    try {
      const messages = await fetchChannelMessages(client, username, 1, minId);

      if (messages.length === 0) {
        console.log(`[tg] No new messages in @${username}`);
        continue;
      }

      console.log(`[tg] @${username}: ${messages.length} new message(s)`);

      for (const msg of messages) {
        if (msg.isVideoNote) {
          await handleStory(msg, username);
        } else {
          await createNotionPost({
            tgMessageId: msg.id,
            tgChannelId: msg.channelId,
            playerSlug,
            text: msg.text,
            transcription: msg.transcription,
            mediaUrls: msg.mediaUrls,
            date: msg.date,
          });
        }

        // Update last seen message ID
        const msgId = parseInt(msg.id);
        if (msgId > (state[username] ?? 0)) {
          state[username] = msgId;
        }
      }

      saveState(state);
    } catch (err) {
      console.error(`[tg] Error processing @${username}:`, err);
    }
  }
}


async function main() {
  console.log("🃏 PokerLife Parser starting...");

  // Initial run
  await pollTelegram();
  await syncNotionToDB();

  // Schedule polling
  setInterval(async () => {
    console.log("[tg] Polling Telegram...");
    await pollTelegram();
  }, TG_POLL_INTERVAL);

  setInterval(async () => {
    console.log("[notion] Syncing ready posts to DB...");
    await syncNotionToDB();
  }, NOTION_POLL_INTERVAL);

  startScraperScheduler();

  console.log(
    `✅ Running — TG poll every ${TG_POLL_INTERVAL / 60000}m, Notion sync every ${NOTION_POLL_INTERVAL / 60000}m`
  );

  // Graceful shutdown
  process.on("SIGTERM", async () => {
    console.log("Shutting down...");
    await disconnectTelegram();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd parser && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd parser && git add src/index.ts
git commit -m "feat: route video_note messages to Stories pipeline in parser"
```

---

## Task 8: Add env vars to .env.example

**Files:**
- Modify: `.env.example`

- [ ] **Step 1: Add S3 vars to `.env.example`**

Open `.env.example` and add the following section (after existing vars):

```bash
# Stories — S3 storage (novps.io S3-compatible)
S3_ENDPOINT=https://s3.novps.io          # your novps.io S3 endpoint
S3_REGION=us-east-1                       # check novps.io dashboard
S3_BUCKET=pokerlife-stories               # bucket name
S3_ACCESS_KEY=                            # S3 access key
S3_SECRET_KEY=                            # S3 secret key
S3_PUBLIC_URL=https://s3.novps.io/pokerlife-stories  # public base URL for serving files

# Parser API endpoint (used by parser to call the API)
API_URL=http://localhost:4000             # in production: http://api:4000 (docker internal)
```

- [ ] **Step 2: Add the same vars to `parser/.env` and root `.env` for local/docker usage**

Manually copy the S3 vars into `parser/.env` (local dev) and root `.env` (docker), filling in the real values from the novps.io dashboard.

- [ ] **Step 3: Commit**

```bash
git add .env.example
git commit -m "chore: add S3 and API_URL env vars to .env.example"
```

---

## Task 9: Add Story type and useStories hook to frontend

**Files:**
- Modify: `web/src/types/api.ts`
- Create: `web/src/hooks/use-stories.ts`

- [ ] **Step 1: Add Story interface to `web/src/types/api.ts`**

Append to `web/src/types/api.ts`:

```typescript
export interface Story {
  id: string;
  s3Url: string;
  duration: number | null;
  date: string;
  createdAt: string;
  player: {
    slug: string;
    nameEn: string;
    nameRu: string | null;
    photoUrl: string | null;
  } | null;
}
```

- [ ] **Step 2: Create `web/src/hooks/use-stories.ts`**

```typescript
"use client";

import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import type { Story } from "@/types/api";

export function useStories(limit = 30) {
  return useQuery({
    queryKey: ["stories"],
    queryFn: () => apiFetch<Story[]>(`/stories?limit=${limit}`),
    staleTime: 2 * 60 * 1000,
  });
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd web && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 4: Commit**

```bash
cd web && git add src/types/api.ts src/hooks/use-stories.ts
git commit -m "feat: add Story type and useStories hook"
```

---

## Task 10: Create StoryCircle component

**Files:**
- Create: `web/src/components/stories/story-circle.tsx`

- [ ] **Step 1: Create `web/src/components/stories/story-circle.tsx`**

```typescript
"use client";

import type { Story } from "@/types/api";

interface Props {
  story: Story;
  onClick: () => void;
  isNew: boolean;
}

export function StoryCircle({ story, onClick, isNew }: Props) {
  const displayName = story.player?.nameRu ?? story.player?.nameEn ?? "—";

  return (
    <button
      onClick={onClick}
      className="relative flex flex-col items-center gap-1 flex-shrink-0 focus:outline-none"
    >
      <div
        className={`w-16 h-16 rounded-full overflow-hidden border-2 transition-colors ${
          isNew ? "border-primary" : "border-muted"
        }`}
      >
        <video
          src={story.s3Url}
          className="w-full h-full object-cover"
          preload="metadata"
          muted
          playsInline
          onLoadedMetadata={(e) => {
            (e.target as HTMLVideoElement).currentTime = 0.1;
          }}
        />
      </div>
      <span className="text-xs text-muted-foreground truncate w-16 text-center leading-tight">
        {displayName}
      </span>
    </button>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd web && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/stories/story-circle.tsx
git commit -m "feat: add StoryCircle component"
```

---

## Task 11: Create StoryViewer component

**Files:**
- Create: `web/src/components/stories/story-viewer.tsx`

- [ ] **Step 1: Create `web/src/components/stories/story-viewer.tsx`**

```typescript
"use client";

import { useEffect, useRef } from "react";
import type { Story } from "@/types/api";

interface Props {
  stories: Story[];
  currentIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function StoryViewer({ stories, currentIndex, onClose, onPrev, onNext }: Props) {
  const story = stories[currentIndex];
  const videoRef = useRef<HTMLVideoElement>(null);

  // Restart and play when switching stories
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.play().catch(() => {}); // ignore autoplay policy errors
  }, [currentIndex]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && currentIndex > 0) onPrev();
      if (e.key === "ArrowRight" && currentIndex < stories.length - 1) onNext();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, onPrev, onNext, currentIndex, stories.length]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
      onClick={onClose}
    >
      {/* Stop click from closing when interacting with inner content */}
      <div
        className="relative flex items-center justify-center"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Player info */}
        {story.player && (
          <div className="absolute top-4 left-4 flex items-center gap-2 z-10">
            {story.player.photoUrl && (
              <img
                src={story.player.photoUrl}
                className="w-8 h-8 rounded-full object-cover"
                alt=""
              />
            )}
            <span className="text-white text-sm font-medium drop-shadow">
              {story.player.nameRu ?? story.player.nameEn}
            </span>
          </div>
        )}

        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-white text-2xl leading-none z-10 hover:opacity-70"
          aria-label="Close"
        >
          ✕
        </button>

        {/* Prev button */}
        {currentIndex > 0 && (
          <button
            onClick={onPrev}
            className="absolute left-[-48px] text-white text-4xl leading-none hover:opacity-70"
            aria-label="Previous"
          >
            ‹
          </button>
        )}

        {/* Next button */}
        {currentIndex < stories.length - 1 && (
          <button
            onClick={onNext}
            className="absolute right-[-48px] text-white text-4xl leading-none hover:opacity-70"
            aria-label="Next"
          >
            ›
          </button>
        )}

        {/* Video */}
        <video
          ref={videoRef}
          src={story.s3Url}
          className="max-h-[80vh] max-w-[90vw] rounded-2xl"
          autoPlay
          playsInline
          onEnded={currentIndex < stories.length - 1 ? onNext : onClose}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd web && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/stories/story-viewer.tsx
git commit -m "feat: add StoryViewer fullscreen component"
```

---

## Task 12: Create StoriesSection component

**Files:**
- Create: `web/src/components/stories/stories-section.tsx`

- [ ] **Step 1: Create `web/src/components/stories/stories-section.tsx`**

```typescript
"use client";

import { useState } from "react";
import { useStories } from "@/hooks/use-stories";
import { StoryCircle } from "./story-circle";
import { StoryViewer } from "./story-viewer";

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

export function StoriesSection() {
  const { data: stories, isLoading } = useStories();
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  if (isLoading) return <StoriesSkeleton />;
  if (!stories?.length) return null;

  return (
    <section className="container mx-auto px-4 py-4">
      <div className="flex gap-4 overflow-x-auto pb-2">
        {stories.map((story, i) => (
          <StoryCircle
            key={story.id}
            story={story}
            onClick={() => setViewerIndex(i)}
            isNew={Date.now() - new Date(story.date).getTime() < TWO_DAYS_MS}
          />
        ))}
      </div>

      {viewerIndex !== null && (
        <StoryViewer
          stories={stories}
          currentIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onPrev={() => setViewerIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : prev))}
          onNext={() =>
            setViewerIndex((prev) => {
              if (prev === null) return null;
              return prev < stories.length - 1 ? prev + 1 : null;
            })
          }
        />
      )}
    </section>
  );
}

function StoriesSkeleton() {
  return (
    <section className="container mx-auto px-4 py-4">
      <div className="flex gap-4 overflow-x-auto pb-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex flex-col items-center gap-1 flex-shrink-0">
            <div className="w-16 h-16 rounded-full bg-muted animate-pulse" />
            <div className="w-12 h-3 rounded bg-muted animate-pulse mt-1" />
          </div>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd web && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/components/stories/stories-section.tsx
git commit -m "feat: add StoriesSection container with skeleton"
```

---

## Task 13: Integrate StoriesSection into homepage

**Files:**
- Modify: `web/src/app/[locale]/page.tsx`

- [ ] **Step 1: Add StoriesSection to `web/src/app/[locale]/page.tsx`**

Replace `web/src/app/[locale]/page.tsx` with:

```typescript
import { useTranslations } from "next-intl";
import { StoriesSection } from "@/components/stories/stories-section";

const SECTIONS = [
  { key: "events", emoji: "🏆" },
  { key: "education", emoji: "📚" },
  { key: "highlights", emoji: "🎯" },
  { key: "offline", emoji: "🎰" },
  { key: "life", emoji: "✈️" },
  { key: "analysis", emoji: "🔍" },
] as const;

export default function HomePage() {
  const t = useTranslations("home");

  return (
    <div>
      {/* Hero */}
      <section className="flex flex-col items-center justify-center py-24 px-4 text-center bg-linear-to-b from-background to-muted/30">
        <h1 className="text-5xl font-bold tracking-tight mb-4">
          {t("hero.title")}
        </h1>
        <p className="text-xl text-muted-foreground max-w-xl">
          {t("hero.subtitle")}
        </p>
      </section>

      {/* Stories */}
      <StoriesSection />

      {/* Section grid */}
      <section className="container mx-auto px-4 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {SECTIONS.map(({ key, emoji }) => (
            <div
              key={key}
              className="group rounded-xl border bg-card p-6 hover:border-primary/50 transition-colors cursor-pointer"
            >
              <div className="text-3xl mb-3">{emoji}</div>
              <h2 className="text-lg font-semibold group-hover:text-primary transition-colors">
                {t(`sections.${key}`)}
              </h2>
              <p className="text-sm text-muted-foreground mt-1">— coming soon</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd web && npx tsc --noEmit
```

Expected: No errors.

- [ ] **Step 3: Commit**

```bash
cd web && git add src/app/[locale]/page.tsx
git commit -m "feat: add StoriesSection to homepage"
```

---

## Done

After all tasks:
1. Parser detects video circles and uploads to S3 automatically
2. API stores stories in DB and serves them
3. Homepage shows a horizontal Stories row above the section grid
4. Viewer opens on click with keyboard navigation and auto-advance

**Manual smoke test steps:**
1. Configure S3 env vars in `parser/.env`
2. `cd parser && npm run dev` — send a video circle to a monitored TG channel, verify `[stories] Synced story` log
3. `curl http://localhost:4000/stories` — verify story appears in JSON
4. `cd web && npm run dev` — open homepage, verify Stories row renders
