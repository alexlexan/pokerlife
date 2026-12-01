# Review fixes D — code quality Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pay down the code-quality debt listed in the reviews of 2026-12-01 (plan C «Later» + streams review) so the codebase stays easy to change: one source of API types, one error format, consistent formatting and accessibility, a proper modal route, tighter auth and data constraints.

**Architecture:** Three lanes that can run in parallel because they touch different files — **API lane** (errors, auth secret, data constraints, headers), **web lane** (formatters, a11y, tokens, modal route, server islands, cleanup), **shared-types lane** (after the API lane: zod schemas in `api/src/contracts/` exported to web). Each task is independently shippable.

**Tech Stack:** Express 5 / Prisma 7, Next.js 16 + next-intl (read `web/AGENTS.md`, `web/node_modules/next/dist/docs/`), zod, vitest.

**Conventions:** as in plans A–C (explicit-path commits, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, migrations via `prisma migrate diff … && migrate deploy && generate`; not in prod).

---

## API lane

### D1. One error format
- Every non-2xx JSON body is `{ error: "<snake_code>", message: "<human text>" }`. Add `api/src/lib/httpError.ts` (`class HttpError(status, code, message)`, `sendError(res, status, code, message)`), make `errorHandler` emit the format (P2002 → 409 `conflict`, P2025 → 404 `not_found`, body-parser → 400 `bad_json` / 413 `too_large`, HttpError passthrough, else 500 `internal`). Replace ad-hoc `res.status(x).json({error: "..."})` across `api/src/routes/**` with `sendError` (keep the existing human messages as `message`; derive stable codes).
- Web: `ApiError` (web/src/lib/api.ts) reads `{error, message}`; the comments UI that maps codes (`comments.errors.*`) keeps working — check every place that switches on `code`.
- CLI (`parser/src/newsroom/agentApi.ts`): error text = `message ?? error`; the guard/tests stay green.
- Tests: errorHandler unit tests; one route test per family if a pattern exists.

### D2. Separate API JWT secret
- API verifies the NextAuth-issued token with `API_JWT_SECRET` (fallback to `NEXTAUTH_SECRET` with a one-time warning so nothing breaks before the env is set) and checks `iss`/`aud` if the web sets them; web signs the API token with the same `API_JWT_SECRET` (find where web mints `accessToken` — NextAuth jwt callback). Document in `.env.example`, docker-compose (web + api), ops/README pre-deploy checklist.

### D3. Data constraints
- `Player.tgChannel` normalized (lowercase, no `@`) on every write path (agent channels, players update) + `@unique`; migration normalizes existing values (and fails loudly on duplicates — none expected locally). `channels.ts` lookups become exact `equals` (drop the insensitive OR).
- `Event.festival` relation `onDelete: Restrict` (deleting a festival with events must be explicit).
- Date-times → `@db.Timestamptz(3)` for `Event.startDate/endDate`, `Festival.startDate/endDate`, `Post.createdAt` (and any other DateTime columns where wall-clock vs UTC matters: Stream.startedAt, PlayerResult.date stays a date). Migration `ALTER COLUMN … TYPE timestamptz USING … AT TIME ZONE 'UTC'`.
- Drop redundant indexes covered by uniques: `Like @@index([postId])` (covered by `@@unique([postId, userId])`), `Subscription @@index([userId])` (covered by the uniques starting with userId).
- Tests for the tgChannel normalizer; `npx prisma migrate status` clean.

### D4. One source of security headers
- API keeps `helmet` (it knows its own needs); nginx stops adding the duplicated headers for the API server block (`proxy_hide_header` is NOT needed — just don't `add_header` X-Frame-Options/nosniff/Referrer-Policy/X-XSS-Protection in the api server; keep HSTS there). For the web server block nginx stays the source (Next doesn't set them). Make `X-XSS-Protection: 0` (modern recommendation) in nginx for web. Validate with `nginx -t` in docker as before.

### D5. Role-scoped agent token (proofreader)
- `AGENT_SECRET` stays full-access. Add optional `AGENT_EDIT_SECRET` that only allows `GET /agent/posts*`, `GET /agent/recent`, `PATCH /agent/posts/:slug/edit`, `GET/PUT /agent/state/scout%3Aproofread`, `GET /agent/players` — middleware maps secret → role; tests. CLI: when env `NEWSROOM_ROLE=editor` (set by the orchestrator only for the proofreader run via the task text — document; the CLI picks `AGENT_EDIT_SECRET` if present). This is defence-in-depth; keep it small.

## Web lane

### D6. Formatting through next-intl
- One helper set in `web/src/lib/format.ts` built on next-intl `useFormatter` / `getFormatter` with the configured `TIME_ZONE`: `formatDate`, `formatDateTime`, `formatRelative`, `formatNumber`, `formatMoney`. Replace the ~8 `locale === "ru" ? "ru-RU" : "en-US"` branches, the en-US subscriber count (profile-header), the browser-locale date in story-viewer, the UTC-only post page date, the no-timezone modal date. Festival schedule keeps its venue-timezone helpers (they are correct and tested).
- Duplicate `pick`/`localName` helpers → one `localName(o, locale)` in derive.ts.

### D7. Accessibility + design tokens
- Visible focus ring on `pill()`, Chip, tabs, cards that are links (`focus-visible:ring-2 ring-brand/60 ring-offset-2 ring-offset-ground`), `aria-label` on icon-only buttons (post-card subscribe, carousel arrows, theme toggle already has one), `aria-pressed` on toggles, alt texts audit on Image usages with empty alt that are not decorative.
- Tokens in `@theme` (globals.css): text scale (`--text-2xs:10px`, `--text-xs-plus:11px`, `--text-13:13px` … only the sizes actually used), `--radius-tile:22px`; replace the repeated arbitrary values (`text-[13px]` ×25, `text-[11px]` ×17, `text-[10px]` ×11, `rounded-[22px]` ×12) with the tokens; `Tile` used where cards duplicate its classes (post-card + skeleton).
- Markdown links: internal links (same host / relative) open in the same tab.

### D8. Cleanup
- Remove `web/src/components/ui/button.tsx` if only `sheet.tsx` uses it (switch sheet to `pill`); move `shadcn` CLI to devDependencies; remove the RU-only unused message key `nav.news`; delete dead exports found by `npx ts-prune` (or knip) in web/src/lib — only obvious ones.

### D9. Post modal as an intercepting route
- Replace the manual `pushState` modal (post-modal.tsx module globals) with Next 16 parallel + intercepting routes: `app/[locale]/@modal/(.)posts/[slug]/page.tsx` rendering the existing `PostModal` (client) around the detail fetched server-side; `app/[locale]/@modal/default.tsx` returns null; closing = `router.back()`; prev/next navigates with `router.replace` between intercepted URLs. Deep link / refresh renders the full post page (already exists). Keep prefetch-on-hover. Read the Next 16 docs on parallel/intercepting routes first; verify in Chrome: open from feed, from player grid, from festival news; back button; refresh; prev/next; mobile.

### D10. Server pages with client islands
- `festival-view.tsx`, `player-view.tsx`, `post-page-view.tsx`: move static parts (hero, facts, schedule list, results tables, post body markdown) to server components; keep only interactive parts client (tabs state, filters, subscribe, likes, modal triggers). Goal: all tabs' content in the initial HTML (SEO), react-markdown out of the client bundle on the post page. Measure the post page JS before/after (`next build` output) and put numbers in the commit body.

## Shared-types lane (after D1)

### D11. Shared API contracts
- `api/src/contracts/*.ts`: zod schemas for the public responses the web consumes (Post list item/detail, Player list/detail, Festival list/detail, Stream list/detail, Comment). API routes build responses through `schema.parse` in tests (not at runtime) to keep them honest. Export types via a tiny workspace path: `web/tsconfig.json` `paths: { "@contracts/*": ["../api/src/contracts/*"] }` (types only; check Next/turbopack can import from outside the app root — if not, generate `web/src/types/contracts.d.ts` with a script `npm run contracts` that copies the inferred types). Replace hand-written duplicates in `web/src/types/api.ts` and `web/src/app/sitemap*` types. Tests: a contract test per endpoint that hits the route handler with fixtures and parses with the schema.

## Self-review
Covers plan C «Later»: shared types (D11), error format (D1), next-intl formatters (D6), intercepting modal (D9), server islands (D10), a11y + tokens (D7), button/shadcn cleanup (D8), role tokens (D5), API_JWT_SECRET (D2), tgChannel unique + Restrict + Timestamptz (D3), helmet/nginx overlap (D4); plus redundant Like/Subscription indexes (D3). Admin panel and analytics are out of scope by owner decision.
