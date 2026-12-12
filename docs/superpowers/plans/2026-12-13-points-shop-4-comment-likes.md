# Points shop 4 — Comment reactions (❤️ = like) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A signed-in user can put ❤️ on a comment (not their own; banned users can't). Every comment shows its reactions with counts and which are mine; the toggle is optimistic. Part 5 (achievement «Душа компании»: 10 / 100 / 1 000 ❤️ on your comments from different people) counts these.

**Owner (2026-12-13): «учти, что потом ещё эмодзи появятся».** So this is built as **comment reactions** with one allowed emoji today, ❤️ (= «лайк»). Adding emoji later = one line in `COMMENT_REACTIONS` + a picker in the UI; no migration, no API change.

**Architecture:** Part 4 of 6 (roadmap `docs/superpowers/plans/2026-12-12-points-shop-roadmap.md`, backlog `docs/product/ideas-backlog.md` «Техдолг: лайки на комментариях»).
- DB: `CommentReaction (commentId, userId, emoji)` with `@@id([commentId, userId, emoji])` (a user may later put several different emoji on one comment, each once) and `@@index([commentId, emoji])`. No counter column: counts come from one `groupBy` per comments page (indexed), so there is nothing to keep in sync and no race.
- API: `POST /comments/:id/reactions` body `{ emoji, on }` → sets that emoji on/off for me (idempotent: a retry or a second tab can't flip it back; the comment must be visible on a published post, like GET), returns the comment's `reactions`. Comment DTO gains `reactions: [{ emoji, count, mine }]` (only emoji with count > 0, in `COMMENT_REACTIONS` order). Allowed list `COMMENT_REACTIONS = ["❤️"] as const` in `api/src/lib/comments/reactions.ts` (+ exported to the contract as a zod enum).
- Web (FSD): inside `features/comments` (where reply / report / delete buttons already live): `model/use-react-comment.ts` (optimistic toggle) and `ui/comment-reactions.tsx` — today renders the ❤️ toggle with its count; written as a list over `comment.reactions` + the allowed emoji so a picker can be added later.

**Tech Stack:** Prisma 7 (migration `comment_reactions`), Express 5, zod contracts, vitest + `api/test/fakePrisma.ts`; Next.js 16, TanStack Query, next-intl, lucide `Heart`.

**Decisions (keep them):**
- Reacting to a hidden / deleted / unknown comment → 404 `not_found`. Own comment → 403 `own_comment`. Banned → 403 `banned` (same check as posting a comment — read `POST /posts/:id/comments`). Unknown emoji → 400 `bad_emoji`. Guest → 401.
- Toggle semantics; concurrent double-click safe: create → on P2002 treat as «already there» and return current state; delete uses `deleteMany` (0 rows = already gone).
- The ❤️ is drawn as a lucide `Heart` (filled when mine), not the emoji glyph, so it matches the UI; future emoji render as text.
- Comments stay chronological (best-first sorting is not in this part).
- Own comment: the count shows, but it is not a button. Guests see counts; clicking asks to sign in (`useAuthGuard`).
- Part 5 «Душа компании» counts ❤️ reactions on your visible comments from distinct users.
- Migration is additive; it runs on deploy (`prisma migrate deploy`).

---

## Working directory and conventions

- Worktree: `$WT=/Users/aleks/Documents/PokerLife-likes`, branch `feat/comment-likes` from `origin/main` (42bb0551). `.env` files copied (never read or commit them); `api/node_modules` symlinked; web deps installed; prisma generated.
- Stage by name; commit message ends with a blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push.
- API: `cd $WT/api && npx vitest run && npx tsc --noEmit`; after contract changes `npm run contracts`. Web: `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint`.
- FSD per `web/AGENTS.md`; arrow components with named `type XProps`; `.tsx` ≤ 200 lines.

---

### Task 1: DB + API

- [ ] **Schema** (`api/prisma/schema.prisma`):

```prisma
/// A reaction on a comment. Allowed emoji: api/src/lib/comments/reactions.ts (today only ❤️ = like).
model CommentReaction {
  commentId String
  comment   Comment  @relation(fields: [commentId], references: [id], onDelete: Cascade)
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  emoji     String
  createdAt DateTime @default(now())

  @@id([commentId, userId, emoji])
  @@index([commentId, emoji])
  @@index([userId])
}
```

`Comment.reactions CommentReaction[]`, `User.commentReactions CommentReaction[]`. Migration: `cd api && npx prisma migrate dev --name comment_reactions` (local dev DB; the CLI reads `api/.env` itself — don't open it). Check the SQL is only CREATE TABLE / indexes / FKs.

- [ ] **`lib/comments/reactions.ts`** (+ test, TDD): `COMMENT_REACTIONS = ["❤️"] as const`, `type CommentEmoji`, `isCommentEmoji(x)`, and `summarize(groups, mine, ids)` → `Map<commentId, { emoji, count, mine }[]>` in `COMMENT_REACTIONS` order, skipping zero counts.
- [ ] **Failing route tests** in `api/src/routes/comments.test.ts` (same helpers as `/report`):
  - react ❤️ on someone else's visible comment → 200 `{ reactions: [{ emoji: "❤️", count: 1, mine: true }] }`;
  - again → removed → `{ reactions: [] }`;
  - create hitting P2002 → returns current state (no error);
  - own → 403 `own_comment`; hidden/unknown → 404; banned → 403 `banned`; guest → 401; `{ emoji: "👍" }` → 400 `bad_emoji`;
  - `GET /posts/:id/comments` → each comment has `reactions` (one `commentReaction.groupBy({ by: ["commentId","emoji"], where: { commentId: { in: ids } }, _count: true })` per page, plus for a signed-in viewer one `findMany({ where: { userId, commentId: { in: ids } } })`; guests: `mine` false).
- [ ] **Implement** `commentsRouter.post("/:id/reactions", requireAuth, …)` in `api/src/routes/comments.ts`; GET list and POST create comment responses include `reactions` (a new comment → `[]`).
- [ ] **Contracts** (`api/src/contracts/comments.ts`): `commentReactionSchema = { emoji: z.enum(COMMENT_REACTIONS), count: z.number().int(), mine: z.boolean() }`; comment gets `reactions: z.array(commentReactionSchema)`; `reactBodySchema { emoji, on: boolean }`, `reactResultSchema { reactions }`; register `CommentReaction`, `CommentReactBody`, `CommentReactResult`. Fix `contracts.test.ts` / `test/contractFixtures.ts`. `npm run contracts`.
- [ ] Checks green (api + web tsc — fix web fixtures if the new required field breaks them). Commit «api: реакции на комментарии (пока ❤️) — CommentReaction, toggle, счётчики».

### Task 2: Web — heart on comments

- [ ] Re-export the new types from `web/src/types/api.ts`.
- [ ] `features/comments/model/use-react-comment.ts`: mutation POST `/comments/:id/reactions` `{ emoji, on: !mine }`; optimistic in the signed-in comments query only (`model/reaction-cache.ts`; the guest key keeps the server's counts): add/remove `mine`, ±1 `count`, drop entries at 0; on error restore only this comment's reactions, refetch, and show the reason (`reactErrorKey` in `model/comment-error.ts`); on success write the server's `reactions` for that comment. Pure helper `setReaction(reactions, emoji, on)` in `features/comments/lib/` with a unit test.
- [ ] `features/comments/ui/comment-reactions.tsx`: today one ❤️ control — lucide `Heart` (filled `fill-current text-brand` when mine) + count when > 0; `aria-pressed`; `aria-label` «Нравится» / «Like» with the count; guests → `useAuthGuard`; own comment → static icon + count (render nothing when count is 0); while pending `aria-disabled` + ignore clicks (not `disabled`, to keep focus). Placed in `comment-row.tsx`'s action line next to reply / report / delete, matching their styles. Messages `comments.like` (+ plural count label) in RU and EN.
- [ ] Look in the browser (own servers on free ports, own Chrome tab; local user «Poker Fox» has a comment on `/posts/artyom-lasovskiy-vyigral-ggmillion-za-10-000-i-zabral-404-48-9eae4c` — own, so not likeable; find another user's comment in the local DB to like, or check own + guest states). Stop servers, close tab, `rm -rf web/.next`.
- [ ] Checks green. Commit «web: ❤️ у комментариев — счётчик и переключение».

### Task 3: Review

- [ ] Whole-branch review (subagent): idempotency / concurrency, query count per page, FSD, a11y, i18n parity, migration safety, readiness for more emoji.
