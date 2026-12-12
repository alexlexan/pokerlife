# Points shop 3 — Cosmetics drawn on every user — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A bought and equipped frame, nick colour and «Океан» badge are visible wherever a user is shown: comments, the comment input, the leaderboard (top 5, podium, rows, the «you» row), market recent stakes, referral friends, the header / auth button / mobile menu avatar, `/me`. Equip / take off also on `/me` («Внешний вид»).

**Architecture:** Part 3 of 6 (roadmap `docs/superpowers/plans/2026-12-12-points-shop-roadmap.md`). API: every user face (`publicUser()`) gets `look: { frame, nick, badge }` (catalog ids, unknown ids dropped); `/me/profile` gets it too. Web (FSD, `web/AGENTS.md`): today the signed-in user is `entities/viewer` and the looks are `entities/cosmetic`; entities can't import each other, so `ViewerAvatar` couldn't draw a frame. Both merge into one entity **`entities/user`** (the user: profile query, nickname rules, looks, and the face components `UserAvatar`, `UserName`, `ViewerAvatar`). Every place that draws a user then uses `UserAvatar` / `UserName`.

**Tech Stack:** Express 5 + Prisma 7 + zod contracts (`npm run contracts` → `web/src/types/contracts.d.ts`), vitest; Next.js 16, TanStack Query, next-intl, Tailwind v4, base-ui.

**Decisions (keep them):**
- No DB change: `User.frameId / nickStyleId / badgeId` exist (part 1).
- `look` ids are validated against the catalog by slot (`itemById(id)?.slot === "FRAME"` etc.); anything else → `null`.
- The badge is drawn right after the nick, small (16 px in lists, 20 px on `/me`), with `label` = the badge title (accessible name).
- The points-history friend stays name-only (no look) — it is text inside a sentence.
- Animations already respect `prefers-reduced-motion` (`.cosmetic-anim`).
- Example nicknames: English (`pokerfox`).

---

## Working directory and conventions

- Worktree (already created): `$WT=/Users/aleks/Documents/PokerLife-shop3`, branch `feat/points-shop-3` from `main` (529f5bf4). `api/.env`, `web/.env.local` copied (never commit, never read them); `api/node_modules` symlinked; `web` deps installed; `prisma generate` done.
- Stage files by name; commit message ends with a blank line + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; never push.
- API checks: `cd $WT/api && npx vitest run && npx tsc --noEmit`. Web checks: `cd $WT/web && rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` (whole project, must be clean).
- **FSD** (`web/AGENTS.md`): layers `shared → entities → features → widgets → app`, only downward imports; slices of one layer never import each other; import a slice only through its `index.ts`; nothing imports `@/app/**`. Legacy `src/components|hooks|lib` may import any layer; move a domain into FSD when you touch it. Components: `export const X = ({…}: XProps) =>`, named `type XProps`, `.tsx` ≤ 200 lines.

## File structure

**API**
- `api/src/lib/profile/public-user.ts` (+ test) — `USER_FACE` adds `frameId, nickStyleId, badgeId`; `userLook(u)`; `publicUser(u)` returns `{ name, image, look }`.
- `api/src/contracts/common.ts` (or wherever `str` lives) — `userLookSchema`; register `UserLook` in `contracts/index.ts`.
- `api/src/contracts/{comments,markets,activity,profile}.ts` — `look` on comment user, market stake user, leader, referral friend, my profile.
- `api/src/routes/{comments,points,markets,me-activity,me}.ts` — pass `look` through; tests updated.

**Web**
- Move `web/src/entities/viewer/*` and `web/src/entities/cosmetic/*` → `web/src/entities/user/` (one slice), delete the old slices, update every importer.
- Create `web/src/entities/user/ui/user-avatar.tsx`, `ui/user-name.tsx`; modify `ui/viewer-avatar.tsx`.
- Modify: `features/comments/ui/comment-row.tsx`, `features/comments/ui/comment-input.tsx`, `components/predictions/leader-row.tsx`, `app/[locale]/predictions/leaderboard/leaderboard-view.tsx`, `app/[locale]/predictions/[slug]/market-recent.tsx`, `features/invite-friends/ui/invite-card.tsx`, `components/mobile-menu.tsx`, `features/change-avatar/ui/avatar-picker.tsx`, `features/equip-cosmetic/model/use-equip.ts`.
- Create `web/src/widgets/profile-settings/ui/appearance-card.tsx`; modify `widgets/profile-settings` to show it; messages `me.appearance.*`.

---

### Task 1: API — `look` on every user face

**Files:** `api/src/lib/profile/public-user.ts`, `public-user.test.ts`, contracts listed above, routes listed above and their tests, `web/src/types/contracts.d.ts` (regenerated).

- [ ] **Step 1: Failing unit test** — `public-user.test.ts`:

```ts
it("adds the equipped look, dropping ids that are not catalog items of that slot", () => {
  const u = { nickname: "pokerfox", name: null, avatarUrl: null, image: null, frameId: "frame-neon", nickStyleId: "nick-gold", badgeId: "ocean-crab" };
  expect(publicUser(u)).toEqual({ name: "pokerfox", image: null, look: { frame: "frame-neon", nick: "nick-gold", badge: "ocean-crab" } });
  expect(publicUser({ ...u, frameId: "nick-gold", nickStyleId: "gone-item", badgeId: null }).look).toEqual({ frame: null, nick: null, badge: null });
});
```

Update the existing `toEqual` assertions in this file (`{name, image}` → add `look: { frame: null, nick: null, badge: null }`; `USER_FACE` gains the three keys). Run → FAIL.

- [ ] **Step 2: Implement**

```ts
import { itemById } from "../shop/catalog";

export const USER_FACE = { nickname: true, name: true, avatarUrl: true, image: true, frameId: true, nickStyleId: true, badgeId: true } as const;
export type UserFace = { nickname: string | null; name: string | null; avatarUrl: string | null; image: string | null; frameId: string | null; nickStyleId: string | null; badgeId: string | null };
export type UserLook = { frame: string | null; nick: string | null; badge: string | null };

const ofSlot = (id: string | null, slot: "FRAME" | "NICK" | "BADGE") => (id && itemById(id)?.slot === slot ? id : null);

/** The cosmetics a user wears (part 1 equip slots), as catalog ids. */
export const userLook = (u: Pick<UserFace, "frameId" | "nickStyleId" | "badgeId">): UserLook =>
  ({ frame: ofSlot(u.frameId, "FRAME"), nick: ofSlot(u.nickStyleId, "NICK"), badge: ofSlot(u.badgeId, "BADGE") });

export function publicUser(u: UserFace) {
  return { name: u.nickname ?? publicName(u.name), image: u.avatarUrl ?? u.image, look: userLook(u) };
}
```

(Keep the existing `publicName` import and the function's style; check the real catalog export names.)

- [ ] **Step 3: Contracts** — next to `str`: `export const userLookSchema = z.object({ frame: str, nick: str, badge: str }).describe("Equipped cosmetics: catalog ids or null");`, register `UserLook` in `contracts/index.ts`. Add `look: userLookSchema` to: comment `user`, `marketStakeSchema.user`, `leaderSchema`, `myReferralsSchema.friends[]`, `myProfileSchema`. `pointsHistoryEntrySchema.friend` stays `{ name }`.

- [ ] **Step 4: Routes** — routes already spread `publicUser(...)`, so most get `look` for free once their select uses `USER_FACE`. Check each: `comments.ts` (select + DTO `{ id, ...publicUser(c.user) }`), `points.ts` leaderboard, `markets.ts` recent, `me-activity.ts` referrals, `me.ts` `profileDto` (PROFILE_SELECT spreads USER_FACE; DTO spreads `publicUser(u)` — confirm `look` ends up in the output). The points-history friend keeps `{ name: publicUser(f).name }`.

- [ ] **Step 5: Tests** — fix every test that pinned the old shape (fixtures: add `frameId: null, nickStyleId: null, badgeId: null` to user rows or rely on `undefined` → `null`; expectations: add `look`). Add one route-level assertion that a comment author with `frameId: "frame-neon"` comes back with `look.frame === "frame-neon"` (comments test) and one for the leaderboard. Run `npx vitest run && npx tsc --noEmit` → PASS; `npm run contracts`.

- [ ] **Step 6: Commit** — `git add` the changed api files and `web/src/types/contracts.d.ts`; message «api: косметика пользователя (look) во всех ответах с автором». Run the web checks too: the regenerated types must not break web `tsc` (if a web file builds a `Leader` by hand — `leaderboard-view.tsx` «you» row — add `look` there now: `look: { frame: null, nick: null, badge: null }`; Task 4 replaces it with the real one).

---

### Task 2: Web — merge `entities/viewer` and `entities/cosmetic` into `entities/user`

Pure move, no behaviour change.

- [ ] **Step 1:** `git mv` every file of `web/src/entities/viewer/` and `web/src/entities/cosmetic/` into `web/src/entities/user/` keeping sub-folders (`api/`, `lib/`, `ui/`). No name clashes expected — check before moving.
- [ ] **Step 2:** One `web/src/entities/user/index.ts` exporting everything both old `index.ts` files exported (header comment: «the user: the signed-in viewer (profile, nickname rules) and how any user looks (frame, nick style, «Океан» badge)»).
- [ ] **Step 3:** Replace every `@/entities/viewer` and `@/entities/cosmetic` import with `@/entities/user` (`grep -rln` in `web/src`; ~17 files). Check that the moved files' relative imports still resolve.
- [ ] **Step 4:** `rm -rf .next && npx vitest run && npx tsc --noEmit && npx eslint` → clean. Commit «web: entities/viewer и entities/cosmetic → entities/user».

---

### Task 3: `UserAvatar`, `UserName`, `ViewerAvatar` with looks

**Files:** `web/src/entities/user/ui/user-avatar.tsx`, `ui/user-name.tsx`, `ui/viewer-avatar.tsx`, `index.ts`; maybe `lib/look.ts` (+ test).

- [ ] **Step 1: `lib/look.ts` (TDD)** — `export const NO_LOOK: UserLook = { frame: null, nick: null, badge: null };` and `badgeTitle(id, locale)` is not needed (titles come from the API catalog, not on the client) — instead `OceanBadge`'s `label` uses `OCEAN_LOOKS[id]`'s rank: add `rank` → label via i18n key `shop.badgeRank` «Значок «Океана», ступень {rank} из 10» / «“Ocean” badge, rank {rank} of 10» (add to both message files). Test that `NO_LOOK` has the 3 null fields and that a look helper `lookOf(x?: { look?: UserLook | null } | null)` returns `NO_LOOK` for missing input. `UserLook` type comes from `@/types/api` (add `UserLook` to the re-export list in `web/src/types/api.ts`).

- [ ] **Step 2: `UserAvatar`**

```tsx
// web/src/entities/user/ui/user-avatar.tsx — any user's avatar wearing their frame.
import { Avatar } from "@/components/ui/avatar";
import type { UserLook } from "@/types/api";
import { AvatarFrame } from "./avatar-frame";

export type UserAvatarProps = { src: string | null | undefined; name: string; look?: UserLook | null; size: number; sizes?: string; className?: string };

export const UserAvatar = ({ src, name, look, size, sizes, className }: UserAvatarProps) => (
  <AvatarFrame frameId={look?.frame ?? null} size={size} className={className}>
    <Avatar src={src ?? null} name={name} sizes={sizes} className="size-full" />
  </AvatarFrame>
);
```

Check `AvatarFrame` without a frame renders a plain `size`×`size` circle so the no-frame case looks exactly like today (same size as the old Tailwind class; e.g. `size-8` = 32 px). Check `Avatar` accepts `className="size-full"` overriding its default `size-9`.

- [ ] **Step 3: `UserName`**

```tsx
// web/src/entities/user/ui/user-name.tsx — a nickname in the user's nick style, followed by their «Океан» badge.
export type UserNameProps = { name: string; look?: UserLook | null; badgeSize?: number; className?: string };
export const UserName = ({ name, look, badgeSize = 16, className }: UserNameProps) => {
  const t = useTranslations("shop");
  const badge = look?.badge ?? null;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <StyledNick styleId={look?.nick ?? null} className="truncate">{name}</StyledNick>
      {badge && <OceanBadge badgeId={badge} size={badgeSize} label={t("badgeRank", { rank: OCEAN_LOOKS[badge]?.rank ?? 0 })} className="shrink-0" />}
    </span>
  );
};
```

(`"use client"` only if `useTranslations` needs it here — next-intl's `useTranslations` works in server and client components; follow how other entity UI does it.)

- [ ] **Step 4: `ViewerAvatar`** — props gain `size: number` (px) instead of relying only on `className`; draws `UserAvatar` with `look = profile?.look`. Update its callers (header 32, auth-button 28, mobile-menu 40, comment-input as today, avatar-picker 104 — read their current classes: `size-8` = 32, `size-7` = 28, `size-10` = 40, `size-26` = 104; keep any ring/brand classes on the wrapper only if they still look right with a frame — when a frame is worn drop the brand ring).

- [ ] **Step 5:** export `UserAvatar`, `UserName`, `NO_LOOK`, `lookOf` from `index.ts`. Checks clean. Commit «web: UserAvatar и UserName — рамка, цвет ника и значок».

---

### Task 4: Draw looks everywhere a user is shown

- [ ] Comments — `features/comments/ui/comment-row.tsx`: `UserAvatar` (32) + `UserName` for the author (keep the anonymous fallback; a deleted / null user → `NO_LOOK`). Comment input — `ViewerAvatar` already carries the look.
- [ ] Leaderboard — `components/predictions/leader-row.tsx` (stays in legacy — the predictions domain moves to FSD in its own refactor; only switch to `UserAvatar` / `UserName`), podium in `leaderboard-view.tsx` (today `size-14` / `md:size-20` = 56 / 80 px: render `UserAvatar` twice, `size={56}` with `md:hidden` and `size={80}` with `hidden md:block`), the «you» row: build it from `useMyProfile()` (`image: profile?.image ?? session image`, `look: profile?.look ?? NO_LOOK`) instead of the session image.
- [ ] Market recent stakes — `app/[locale]/predictions/[slug]/market-recent.tsx`: `UserAvatar` (28) + `UserName` if the name is shown there.
- [ ] Referral friends — `features/invite-friends/ui/invite-card.tsx`: `UserAvatar` (32); keep the overlapping stack look (`ring-2 ring-surface` on the wrapper).
- [ ] Mobile menu name — `UserName` with `profile.look`. `/me` avatar picker name — `UserName` (badge 20).
- [ ] Look at each in the browser (desktop + narrow), with a test user wearing a frame + `nick-gold` + `ocean-shark`, and with nothing worn (must look as before).
- [ ] Checks clean. Commit «web: косметика видна в комментариях, рейтинге, ставках и меню».

---

### Task 5: Equip on `/me` and fresh looks after equip

- [ ] **`useEquip`** (`features/equip-cosmetic/model/use-equip.ts`): on settled also invalidate everything that shows the viewer's face: `qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== "me" || q.queryKey[1] === "profile" || q.queryKey[1] === "shop" })` — follow the pattern in `features/edit-nickname/model/use-update-nickname.ts`. Optimistic: also patch `MY_PROFILE_KEY.look` (`{ ...old, look: { ...old.look, [field]: itemId } }`) and roll it back on error like the shop cache.
- [ ] **«Внешний вид» on `/me`** — `widgets/profile-settings/ui/appearance-card.tsx`: a `Tile` with three rows (Рамка / Ник / Значок). Each row: the owned items of that slot (from `useMyShop().owned` + `useShop()` items for titles) as small chips with a preview (`UserAvatar` 36 with that frame / `StyledNick` / `OceanBadge` 24) — the equipped one highlighted; click equips it (`useEquip` from `@/features/equip-cosmetic` — export the hook from its `index.ts` if not exported), «Снять» clears the slot. Empty slot: «Пока нет — в магазине» link to `/shop/profile`. Header link «Все награды →» `/shop/profile`. Show the card in `profile-settings` under the profile card. Messages `me.appearance.{title, frame, nick, badge, none, takeOff, all}` RU/EN.
- [ ] Checks clean. Look in the browser: equip on `/me` → header avatar and the comment you wrote update without reload. Commit «web: «Внешний вид» на /me — надеть и снять косметику».

---

### Task 6: Final review and look

- [ ] Whole-branch review (subagent): FSD, a11y (badge label, focus on chips), no layout shift where nothing is worn, cache invalidation after equip, contract tests.
- [ ] Browser pass desktop + narrow, dark + light. Then, only when the owner asks: push `feat/points-shop-3`.
