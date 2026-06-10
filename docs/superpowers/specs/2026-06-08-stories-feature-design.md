# Stories Feature Design
**Date:** 2026-06-08

## Overview

Telegram video circles (кружочки, `video_note`) from player channels are automatically downloaded, uploaded to S3, and displayed as an Instagram Stories-style section on the homepage.

---

## Architecture

```
TG Channel (polling every 5min)
        ↓
  telegram/channel.ts
        ↓
  isVideoNote(message)?
  ┌─────────┴──────────┐
  YES                  NO
  ↓                    ↓
Stories flow      Existing Notion flow
(S3 → API)        (unchanged)
```

Single TG polling loop, single `state.json` per channel, one gramjs connection. Routing happens at message dispatch level.

---

## 1. Database — Story Model

```prisma
model Story {
  id           Int      @id @default(autoincrement())
  tgMessageId  String
  tgChannelId  String
  playerId     Int?
  player       Player?  @relation(fields: [playerId], references: [id])
  s3Url        String
  duration     Int?     // seconds
  date         DateTime // original TG publish date
  createdAt    DateTime @default(now())

  @@unique([tgChannelId, tgMessageId])
}
```

- `playerId` is optional — matched via `Player.tgChannel === tgChannelId`
- If no player match, story is saved without player association
- `Player` model gets `stories Story[]` relation

---

## 2. Parser Changes

### Routing in `telegram/channel.ts`

```typescript
if (isVideoNote(message)) {
  await handleStory(message, channelId)
} else {
  await handlePost(message) // existing flow, unchanged
}

function isVideoNote(message): boolean {
  return message.media?.document?.attributes
    ?.some(a => a.className === 'DocumentAttributeVideo' && a.roundMessage === true)
}
```

### New module: `parser/src/stories/`

**`uploader.ts`**
- Downloads video_note to `Buffer` (no disk write)
- Uploads to S3: `stories/{tgChannelId}/{tgMessageId}.mp4`
- Returns public URL: `${S3_PUBLIC_URL}/stories/{tgChannelId}/{tgMessageId}.mp4`
- Uses `@aws-sdk/client-s3` with `PutObjectCommand`

**`sync.ts`**
- `POST /stories/sync` with `x-sync-secret` header
- Body: `{ tgMessageId, tgChannelId, s3Url, duration, date }`
- Upserts story (idempotent via unique constraint)
- Player matched server-side: `Player.tgChannel === tgChannelId`

### New environment variables (parser/.env + root .env)

```
S3_ENDPOINT=       # novps.io S3 endpoint URL
S3_REGION=         # e.g. ru-1
S3_BUCKET=         # bucket name
S3_ACCESS_KEY=
S3_SECRET_KEY=
S3_PUBLIC_URL=     # base public URL for serving files
```

---

## 3. API Changes

### New file: `api/src/routes/stories.ts`

**`POST /stories/sync`** — `requireSyncSecret` middleware
- Upsert Story by `(tgChannelId, tgMessageId)`
- Match player: find `Player` where `tgChannel === tgChannelId`, use `id` as `playerId`
- Returns `{ id, s3Url }`

**`GET /stories`**
- Query params: `?limit=30&cursor=` (cursor-based pagination by `id`)
- Returns stories sorted `date DESC`, includes player:
```json
[{
  "id": 1,
  "s3Url": "https://...",
  "duration": 58,
  "date": "2026-06-08T12:00:00Z",
  "player": {
    "slug": "ivan-petrov",
    "nameRu": "Иван Петров",
    "nameEn": "Ivan Petrov",
    "photoUrl": "..."
  }
}]
```

Register route in `api/src/index.ts`: `app.use('/stories', storiesRouter)`

---

## 4. Frontend Components

### `web/src/components/stories/`

**`stories-section.tsx`** — top-level section on homepage
- TanStack Query hook `useStories()` → `GET /stories?limit=30`
- Horizontal scrollable row
- Opens `StoryViewer` on click

**`story-circle.tsx`** — individual circle thumbnail
- `<video>` element with `preload="metadata"`, `currentTime=0.1` for poster frame
- Circular crop via `rounded-full`
- Player name below (nameRu / nameEn via locale)
- "Новое" badge for stories from last 48h

**`story-viewer.tsx`** — fullscreen overlay
- Video autoplay, loop=false
- Player photo + name in top-left
- Close button (×) top-right
- Arrow navigation ← → between stories
- Keyboard: Escape to close, ArrowLeft/ArrowRight to navigate

### Homepage integration

Add `<StoriesSection />` between header and category grid in `web/src/app/[locale]/page.tsx`.

### New TanStack Query hook

`web/src/hooks/use-stories.ts` → `GET ${API_URL}/stories?limit=30`

---

## 5. Data Flow Summary

```
TG video_note message
  → parser detects roundMessage=true
  → download to Buffer
  → upload to S3: stories/{channelId}/{messageId}.mp4
  → POST /stories/sync (tgMessageId, tgChannelId, s3Url, duration, date) → upsert Story in DB
  → GET /stories → frontend Stories section
```

---

## 6. Out of Scope

- Manual moderation (auto-publish only)
- Story expiration (all stories permanent, newest first)
- Transcription of video circles (Whisper not applied to stories)
- Stories from non-player channels
