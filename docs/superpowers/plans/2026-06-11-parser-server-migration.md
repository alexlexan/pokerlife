# Parser Server Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate all local state from the parser — TG session, poll state, and media files all move to DB/S3; channel list becomes dynamic from `Player.tgChannel`.

**Architecture:** New `Config` key-value table in Postgres stores TG session and poll state. Parser reads/writes these via internal API endpoints protected by `x-sync-secret`. Media downloads skip local disk — buffered in memory and uploaded directly to S3.

**Tech Stack:** Prisma 7, Express 5, gramjs (`telegram`), AWS S3 SDK (`@aws-sdk/client-s3`)

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `api/prisma/schema.prisma` | Add `Config` model |
| Create | `api/src/routes/config.ts` | `GET/PUT /config/:key` |
| Modify | `api/src/routes/players.ts` | Add `GET /players/tg-channels` |
| Modify | `api/src/index.ts` | Register config router |
| Create | `parser/src/lib/api.ts` | Typed helpers: `getConfig`, `setConfig`, `getTgChannels` |
| Create | `parser/src/lib/s3.ts` | Shared `uploadBuffer` + `uploadVideoNote` + `uploadMedia` |
| Modify | `parser/src/stories/uploader.ts` | Re-export from `lib/s3.ts` |
| Modify | `parser/src/telegram/channel.ts` | `downloadMedia` → S3 (no disk) |
| Modify | `parser/src/telegram/client.ts` | Session load/save via API |
| Modify | `parser/src/index.ts` | Remove `state.json`; channels + state via API |
| Modify | `parser/src/auth.ts` | Save session via API, print to stdout |
| Modify | `docker-compose.yml` | Remove volumes, add `TG_SESSION_INIT` |

---

## Task 1: Add Config model to Prisma schema

**Files:**
- Modify: `api/prisma/schema.prisma`

- [ ] **Step 1: Add model**

Open `api/prisma/schema.prisma`. Add at the end of the file:

```prisma
// ─── Config (key-value store for internal state) ─────────────────────────────

model Config {
  key       String   @id
  value     String   @db.Text
  updatedAt DateTime @updatedAt
}
```

- [ ] **Step 2: Create migration**

```bash
cd api
npx prisma migrate dev --name add_config_table
```

Expected output: `✔  Generated Prisma Client` and migration file created in `prisma/migrations/`.

- [ ] **Step 3: Verify table exists**

```bash
cd api
npx prisma studio
```

Open browser → confirm `Config` table visible. Close studio (Ctrl+C).

- [ ] **Step 4: Commit**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/
git commit -m "feat(db): add Config key-value table"
```

---

## Task 2: API config router

**Files:**
- Create: `api/src/routes/config.ts`

- [ ] **Step 1: Create the router**

Create `api/src/routes/config.ts`:

```typescript
import { Router, Request, Response } from "express";
import { prisma } from "../lib/prisma";

const router = Router();

function requireSyncSecret(req: Request, res: Response, next: () => void) {
  if (req.headers["x-sync-secret"] !== process.env.SYNC_SECRET) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

// GET /config/:key
router.get("/:key", requireSyncSecret, async (req: Request, res: Response) => {
  const record = await prisma.config.findUnique({
    where: { key: req.params.key as string },
  });
  if (!record) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json({ key: record.key, value: record.value });
});

// PUT /config/:key   body: { value: string }
router.put("/:key", requireSyncSecret, async (req: Request, res: Response) => {
  const { value } = req.body as { value: string };
  if (typeof value !== "string") {
    res.status(400).json({ error: "value must be a string" });
    return;
  }
  await prisma.config.upsert({
    where: { key: req.params.key as string },
    create: { key: req.params.key as string, value },
    update: { value },
  });
  res.json({ ok: true });
});

export default router;
```

- [ ] **Step 2: Register router in api/src/index.ts**

Open `api/src/index.ts`. Add import and mount:

```typescript
import configRouter from "./routes/config";
```

Add after the existing `app.use("/stories", storiesRouter);` line:

```typescript
app.use("/config", configRouter);
```

- [ ] **Step 3: Start API and verify**

```bash
cd api && npm run dev
```

In a separate terminal:

```bash
# Write a value
curl -s -X PUT http://localhost:4000/config/test_key \
  -H "Content-Type: application/json" \
  -H "x-sync-secret: $SYNC_SECRET" \
  -d '{"value":"hello"}' | jq

# Expected: {"ok":true}

# Read it back
curl -s http://localhost:4000/config/test_key \
  -H "x-sync-secret: $SYNC_SECRET" | jq

# Expected: {"key":"test_key","value":"hello"}

# Verify 401 without secret
curl -s http://localhost:4000/config/test_key | jq
# Expected: {"error":"Unauthorized"}

# Verify 404 for missing key
curl -s http://localhost:4000/config/nonexistent \
  -H "x-sync-secret: $SYNC_SECRET" | jq
# Expected: {"error":"Not found"}
```

Stop the dev server.

- [ ] **Step 4: Commit**

```bash
git add api/src/routes/config.ts api/src/index.ts
git commit -m "feat(api): add /config key-value endpoints"
```

---

## Task 3: Add GET /players/tg-channels endpoint

**Files:**
- Modify: `api/src/routes/players.ts`

- [ ] **Step 1: Add endpoint**

Open `api/src/routes/players.ts`. Add the `requireSyncSecret` function is already defined in that file — use it.

Add this block **before** the `router.get("/:slug", ...)` handler (to avoid slug collision):

```typescript
// GET /players/tg-channels — list players with a TG channel (internal)
router.get("/tg-channels", requireSyncSecret, async (_req, res) => {
  try {
    const players = await prisma.player.findMany({
      where: { tgChannel: { not: null } },
      select: { tgChannel: true, slug: true },
    });
    res.json(
      players.map((p) => ({ username: p.tgChannel!, playerSlug: p.slug }))
    );
  } catch {
    res.status(500).json({ error: "Internal server error" });
  }
});
```

- [ ] **Step 2: Verify**

```bash
cd api && npm run dev
```

```bash
curl -s http://localhost:4000/players/tg-channels \
  -H "x-sync-secret: $SYNC_SECRET" | jq
# Expected: [] or array of { username, playerSlug } objects
```

Stop dev server.

- [ ] **Step 3: Commit**

```bash
git add api/src/routes/players.ts
git commit -m "feat(api): add GET /players/tg-channels endpoint"
```

---

## Task 4: Parser API client helper

**Files:**
- Create: `parser/src/lib/api.ts`

- [ ] **Step 1: Create helper**

Create `parser/src/lib/api.ts`:

```typescript
const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;

const headers = {
  "Content-Type": "application/json",
  "x-sync-secret": SYNC_SECRET,
};

export async function getConfig(key: string): Promise<string | null> {
  const res = await fetch(`${API_URL}/config/${key}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`getConfig(${key}) failed: ${res.status}`);
  const data = await res.json() as { key: string; value: string };
  return data.value;
}

export async function setConfig(key: string, value: string): Promise<void> {
  const res = await fetch(`${API_URL}/config/${key}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ value }),
  });
  if (!res.ok) throw new Error(`setConfig(${key}) failed: ${res.status}`);
}

export interface TgChannel {
  username: string;
  playerSlug: string;
}

export async function getTgChannels(): Promise<TgChannel[]> {
  const res = await fetch(`${API_URL}/players/tg-channels`, { headers });
  if (!res.ok) throw new Error(`getTgChannels failed: ${res.status}`);
  return res.json() as Promise<TgChannel[]>;
}
```

- [ ] **Step 2: Commit**

```bash
git add parser/src/lib/api.ts
git commit -m "feat(parser): add API client helper (config + tg-channels)"
```

---

## Task 5: Extract shared S3 upload helper

**Files:**
- Create: `parser/src/lib/s3.ts`
- Modify: `parser/src/stories/uploader.ts`

- [ ] **Step 1: Create lib/s3.ts**

Create `parser/src/lib/s3.ts`:

```typescript
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION ?? "us-east-1",
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY!,
    secretAccessKey: process.env.S3_SECRET_KEY!,
  },
  forcePathStyle: true,
});

/**
 * Uploads a buffer to S3 and returns the public URL.
 */
export async function uploadBuffer(
  buffer: Buffer,
  key: string,
  contentType: string
): Promise<string> {
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    })
  );
  return `${process.env.S3_PUBLIC_URL}/${key}`;
}

/**
 * Uploads a video note (story circle) to S3.
 * Key: assets/stories/<channelUsername>/<messageId>.mp4
 */
export async function uploadVideoNote(
  buffer: Buffer,
  channelUsername: string,
  messageId: string
): Promise<string> {
  return uploadBuffer(
    buffer,
    `assets/stories/${channelUsername}/${messageId}.mp4`,
    "video/mp4"
  );
}

/**
 * Uploads a regular media file (photo/video/audio) to S3.
 * Key: assets/media/<channelUsername>/<messageId><ext>
 */
export async function uploadMedia(
  buffer: Buffer,
  channelUsername: string,
  messageId: string,
  ext: string
): Promise<string> {
  const contentType = extToContentType(ext);
  return uploadBuffer(
    buffer,
    `assets/media/${channelUsername}/${messageId}${ext}`,
    contentType
  );
}

function extToContentType(ext: string): string {
  switch (ext) {
    case ".jpg": return "image/jpeg";
    case ".png": return "image/png";
    case ".gif": return "image/gif";
    case ".mp4": return "video/mp4";
    case ".ogg": return "audio/ogg";
    default:     return "application/octet-stream";
  }
}
```

- [ ] **Step 2: Update stories/uploader.ts to re-export from lib/s3.ts**

Replace the entire content of `parser/src/stories/uploader.ts` with:

```typescript
// Re-exported from lib/s3.ts for backwards compatibility
export { uploadVideoNote } from "../lib/s3";
```

- [ ] **Step 3: Verify no import errors**

```bash
cd parser && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add parser/src/lib/s3.ts parser/src/stories/uploader.ts
git commit -m "refactor(parser): extract shared S3 upload helper to lib/s3.ts"
```

---

## Task 6: Rewrite downloadMedia to use S3

**Files:**
- Modify: `parser/src/telegram/channel.ts`

- [ ] **Step 1: Replace downloadMedia function**

Open `parser/src/telegram/channel.ts`.

Remove ONLY the `const MEDIA_DIR = path.join(process.cwd(), "media")` line (keep `fs` and `path` imports — still needed for temp files during transcription).

Add this import at the top (after existing imports):

```typescript
import * as os from "os";
import { uploadMedia } from "../lib/s3";
```

Replace the entire `downloadMedia` function (lines ~115-158) with:

```typescript
async function downloadMedia(
  client: TelegramClient,
  msg: Api.Message,
  channelUsername: string
): Promise<{ mediaUrls: string[]; transcription?: string }> {
  if (!msg.media) return { mediaUrls: [] };

  try {
    const downloadPromise = client.downloadMedia(msg.media, {}) as Promise<Buffer>;
    const timeoutPromise = new Promise<null>((_, reject) =>
      setTimeout(() => reject(new Error("Download timeout")), 30_000)
    );
    const buffer = (await Promise.race([downloadPromise, timeoutPromise])) as Buffer | null;
    if (!buffer) return { mediaUrls: [] };

    const ext = detectExtension(buffer);
    const s3Url = await uploadMedia(buffer, channelUsername, String(msg.id), ext);
    console.log(`[tg] Uploaded media to S3: ${s3Url}`);

    let transcription: string | undefined;
    if (isAudioVideo(ext)) {
      try {
        // transcribeFile expects a file path — write temp file, transcribe, delete
        const tmpPath = path.join(os.tmpdir(), `tg_${msg.id}${ext}`);
        fs.writeFileSync(tmpPath, buffer);
        const result = await transcribeFile(tmpPath);
        fs.unlinkSync(tmpPath);
        if (result) transcription = result;
      } catch (err) {
        console.error(`[whisper] Transcription failed for msg #${msg.id}:`, (err as Error).message);
      }
    }

    return { mediaUrls: [s3Url], transcription };
  } catch (err) {
    console.error(`[tg] Failed to process media for msg #${msg.id}:`, err);
    return { mediaUrls: [] };
  }
}
```

- [ ] **Step 2: Verify types**

```bash
cd parser && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add parser/src/telegram/channel.ts
git commit -m "feat(parser): upload media to S3 directly, remove local media/ writes"
```

---

## Task 7: Session management via API

**Files:**
- Modify: `parser/src/telegram/client.ts`

- [ ] **Step 1: Rewrite client.ts**

Replace the entire content of `parser/src/telegram/client.ts` with:

```typescript
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import { getConfig, setConfig } from "../lib/api";

const CONFIG_KEY = "tg_session";
const RETRY_INTERVAL_MS = 30_000;

let _client: TelegramClient | null = null;

async function loadSessionString(): Promise<string> {
  const fromDb = await getConfig(CONFIG_KEY);
  if (fromDb) return fromDb;

  const fromEnv = process.env.TG_SESSION_INIT ?? "";
  if (fromEnv) {
    console.log("[tg] No session in DB, using TG_SESSION_INIT from env");
    return fromEnv;
  }

  return "";
}

async function saveSessionString(session: string): Promise<void> {
  try {
    await setConfig(CONFIG_KEY, session);
  } catch (err) {
    console.error("[tg] Failed to save session to DB:", err);
  }
}

/**
 * Returns a connected TelegramClient.
 * If no session is available, retries every 30s instead of exiting —
 * avoids crash loop when waiting for `npm run auth` to run.
 */
export async function getTelegramClient(): Promise<TelegramClient> {
  if (_client?.connected) return _client;

  const apiId = parseInt(process.env.TELEGRAM_API_ID!);
  const apiHash = process.env.TELEGRAM_API_HASH!;

  while (true) {
    const sessionString = await loadSessionString();

    if (!sessionString) {
      console.warn("[tg] No session available. Run: npm run auth");
      console.warn(`[tg] Retrying in ${RETRY_INTERVAL_MS / 1000}s...`);
      await new Promise((r) => setTimeout(r, RETRY_INTERVAL_MS));
      continue;
    }

    const session = new StringSession(sessionString);
    _client = new TelegramClient(session, apiId, apiHash, {
      connectionRetries: 5,
    });

    try {
      await _client.connect();
      const updated = _client.session.save() as unknown as string;
      await saveSessionString(updated);
      return _client;
    } catch (err) {
      console.error("[tg] Connection failed:", err);
      _client = null;
      await new Promise((r) => setTimeout(r, RETRY_INTERVAL_MS));
    }
  }
}

export async function saveCurrentSession(): Promise<void> {
  if (!_client) return;
  const updated = _client.session.save() as unknown as string;
  await saveSessionString(updated);
}

export async function disconnectTelegram(): Promise<void> {
  if (_client?.connected) {
    await _client.disconnect();
  }
}
```

- [ ] **Step 2: Verify types**

```bash
cd parser && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add parser/src/telegram/client.ts
git commit -m "feat(parser): load/save TG session via API (DB), retry on missing session"
```

---

## Task 8: Remove state.json, use dynamic channels

**Files:**
- Modify: `parser/src/index.ts`

- [ ] **Step 1: Rewrite index.ts**

Replace the entire content of `parser/src/index.ts` with:

```typescript
import "dotenv/config";
import { getTelegramClient, disconnectTelegram, saveCurrentSession } from "./telegram/client";
import { fetchChannelMessages, TgMessage } from "./telegram/channel";
import { createNotionPost } from "./notion/client";
import { syncNotionToDB } from "./sync/notion-to-db";
import { startScraperScheduler } from "./scraper/scheduler";
import { uploadVideoNote } from "./stories/uploader";
import { syncStory } from "./stories/sync";
import { getConfig, setConfig, getTgChannels, TgChannel } from "./lib/api";

const STATE_KEY = "tg_poll_state";
const TG_POLL_INTERVAL = 5 * 60 * 1000;
const NOTION_POLL_INTERVAL = 5 * 60 * 1000;

type PollState = Record<string, number>; // channelUsername → lastMessageId

async function loadState(): Promise<PollState> {
  const raw = await getConfig(STATE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as PollState;
  } catch {
    return {};
  }
}

async function saveState(state: PollState): Promise<void> {
  await setConfig(STATE_KEY, JSON.stringify(state));
}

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

async function pollTelegram(): Promise<void> {
  const [state, channels] = await Promise.all([
    loadState(),
    getTgChannels(),
  ]);

  if (channels.length === 0) {
    console.log("[tg] No channels configured (add tgChannel to a player)");
    return;
  }

  let client;
  try {
    client = await getTelegramClient();
  } catch (err) {
    console.error("[tg] Failed to connect:", err);
    return;
  }

  for (const { username, playerSlug } of channels) {
    const minId = state[username] ?? 0;

    try {
      const messages = await fetchChannelMessages(client, username, 50, minId);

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

        const msgId = parseInt(msg.id);
        if (msgId > (state[username] ?? 0)) {
          state[username] = msgId;
        }
      }
    } catch (err) {
      console.error(`[tg] Error processing @${username}:`, err);
    }
  }

  await saveState(state);
  await saveCurrentSession();
}

async function main() {
  console.log("🃏 PokerLife Parser starting...");

  await pollTelegram();
  await syncNotionToDB();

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

- [ ] **Step 2: Verify types**

```bash
cd parser && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add parser/src/index.ts
git commit -m "feat(parser): dynamic channels from DB, state via API, remove state.json"
```

---

## Task 9: Update auth.ts to save session to DB

**Files:**
- Modify: `parser/src/auth.ts`

- [ ] **Step 1: Rewrite auth.ts**

Replace the entire content of `parser/src/auth.ts` with:

```typescript
/**
 * Run once to authenticate with Telegram and save the session to DB.
 * Usage: npm run auth
 *
 * Requires in .env: TELEGRAM_API_ID, TELEGRAM_API_HASH, API_URL, SYNC_SECRET
 */
import "dotenv/config";
import { TelegramClient } from "telegram";
import { StringSession } from "telegram/sessions";
import * as readline from "readline";
import { setConfig } from "./lib/api";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q: string) => new Promise<string>((r) => rl.question(q, r));

async function main() {
  const apiId = parseInt(process.env.TELEGRAM_API_ID!);
  const apiHash = process.env.TELEGRAM_API_HASH!;

  if (!apiId || !apiHash) {
    console.error("Set TELEGRAM_API_ID and TELEGRAM_API_HASH in .env");
    process.exit(1);
  }

  const client = new TelegramClient(new StringSession(""), apiId, apiHash, {
    connectionRetries: 3,
  });

  await client.start({
    phoneNumber: async () => ask("Phone number (with country code, e.g. +7999...): "),
    password: async () => ask("2FA password (leave empty if none): "),
    phoneCode: async () => ask("Code from Telegram: "),
    onError: (err) => console.error(err),
  });

  const session = client.session.save() as unknown as string;

  console.log("\n✅ Authenticated");
  console.log("Session string (for TG_SESSION_INIT env var if needed):");
  console.log(session);

  try {
    await setConfig("tg_session", session);
    console.log("\n✅ Session saved to DB via API");
  } catch (err) {
    console.error("\n❌ Could not save session to DB:", err);
    console.error("Set TG_SESSION_INIT env var manually with the session string above.");
  }

  await client.disconnect();
  rl.close();
}

main();
```

- [ ] **Step 2: Verify types**

```bash
cd parser && npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add parser/src/auth.ts
git commit -m "feat(parser): auth saves session to DB via API, prints fallback to stdout"
```

---

## Task 10: Update docker-compose.yml

**Files:**
- Modify: `docker-compose.yml`

- [ ] **Step 1: Remove volumes and add TG_SESSION_INIT**

Open `docker-compose.yml`.

In the `parser` service `environment` block, add:

```yaml
      TG_SESSION_INIT: ${TG_SESSION_INIT:-}
```

In the `parser` service `volumes` block, remove these two lines:

```yaml
      - parser_sessions:/app/sessions
      - parser_media:/app/media
```

Remove the entire `volumes:` block entries for `parser_sessions` and `parser_media`:

```yaml
  parser_sessions:
  parser_media:
```

- [ ] **Step 2: Add TG_SESSION_INIT to .env.example**

Open root `.env.example`. Add:

```
TG_SESSION_INIT=   # Optional: gramjs session string for first deploy before running auth
```

- [ ] **Step 3: Verify docker-compose syntax**

```bash
docker-compose config --quiet
```

Expected: no errors (exit code 0).

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml .env.example
git commit -m "chore: remove parser local volumes, add TG_SESSION_INIT env var"
```

---

## First Deploy Checklist

After all tasks are merged and deployed:

1. `docker-compose up -d --build` — all services start
2. Parser will loop with "No session available. Run: npm run auth"
3. On server: `docker exec -it pokerlife_parser npm run auth`
4. Enter phone + code → session saved to DB
5. `docker-compose restart parser` → parser picks up session from DB, starts polling
