# Parser Server Migration

**Date**: 2026-06-11
**Status**: Approved

## Goal

Eliminate all local state from the parser service:
- TG session → DB
- Poll state (last message IDs) → DB
- Media files → S3 (in memory, no disk)
- Hardcoded channel list → dynamic from `Player.tgChannel`

After this change, the parser container has zero persistent state: it can be restarted/redeployed freely without losing session or progress.

---

## DB Changes

### New model: `Config`

```prisma
model Config {
  key       String   @id
  value     String   @db.Text
  updatedAt DateTime @updatedAt
}
```

Used to store:
| key | value |
|-----|-------|
| `tg_session` | gramjs session string |
| `tg_poll_state` | JSON `{ "<channelUsername>": <lastMessageId> }` |

---

## API Changes

### `GET /config` and `PUT /config` routes

New router `api/src/routes/config.ts`. Both endpoints require `x-sync-secret`.

```
GET  /config/:key         → { key, value }  (404 if not found)
PUT  /config/:key         → { ok: true }    body: { value: string }
```

### `GET /players/tg-channels`

New endpoint on the existing players router:

```
GET /players/tg-channels  → [{ username: string, playerSlug: string }]
```

Returns all players where `tgChannel IS NOT NULL`. Protected by `x-sync-secret`.

---

## Parser Changes

### `telegram/client.ts`

Session lifecycle:
1. On `getTelegramClient()`: fetch session string via `GET /config/tg_session`
   - If 404 or empty: fall back to `process.env.TG_SESSION_INIT` (for first deploy)
   - If both empty: throw with message "Run npm run auth to initialize session"
2. After `client.connect()`: save updated session via `PUT /config/tg_session`

If no session available (DB empty + no `TG_SESSION_INIT`): log clear message and retry every 30s instead of exiting — avoids crash loop with `restart: unless-stopped`.

### `index.ts`

State lifecycle:
- Remove `state.json`, `loadState()`, `saveState()`
- On each `pollTelegram()`:
  1. Load state: `GET /config/tg_poll_state` → parse JSON (default `{}` if 404)
  2. Load channels: `GET /players/tg-channels`
  3. Process new messages per channel
  4. Save state: `PUT /config/tg_poll_state` with updated JSON
  5. Save updated TG session: `PUT /config/tg_session`

Note: state starts at `{}` on first deploy (minId = 0). Parser will re-process historical messages and create Notion drafts from scratch. This is intentional.

### `telegram/channel.ts`

`downloadMedia()` rewrite:
- Remove all `fs` usage (no `media/` directory)
- Download media buffer in memory
- Upload to S3: `assets/media/<channelUsername>/<messageId><ext>`
- Return S3 public URL instead of local `/media/...` path

S3 upload uses the same `uploadVideoNote` pattern already in `stories/uploader.ts` — extract a shared `uploadBuffer(buffer, key, contentType)` helper.

### `auth.ts`

After successful login:
- Save session via `PUT /config/tg_session` (requires `API_URL` + `SYNC_SECRET` in `.env`)
- Print session string to stdout as fallback (for `TG_SESSION_INIT` env var)
- No longer write `session.txt`

### `docker-compose.yml`

Remove:
- `parser_sessions` volume
- `parser_media` volume

Parser service environment: add `TG_SESSION_INIT` (optional, used only on first deploy before auth).

---

## First Deploy Flow

1. Deploy all services: `docker-compose up -d --build`
2. API must be healthy before parser starts (already ensured by `depends_on`)
3. Parser starts with no session → logs error, exits
4. Run auth: `docker exec -it pokerlife_parser npm run auth`
   - Interactive: enter phone + code
   - Saves session to DB via API
5. Restart parser: `docker-compose restart parser`
6. Parser loads session from DB, starts polling

Alternative: run `npm run auth` locally against the remote API (set `API_URL` to `https://api.pokerlife.ru` in local `.env`), then no need to `docker exec`.

---

## Security

- `GET /config/:key` — requires `x-sync-secret` (session string is sensitive)
- `PUT /config/:key` — requires `x-sync-secret`
- `GET /players/tg-channels` — requires `x-sync-secret`
- `/config/*` routes should NOT be publicly proxied by nginx (api is internal-only behind nginx anyway via the `internal` Docker network — external access goes through `api.pokerlife.ru` which nginx proxies)

---

## Non-Goals

- State migration from `state.json` — start from 0
- Streaming upload for large media — buffer in memory is acceptable at current scale
- Bot API replacement — gramjs stays