# GA4 events on user actions — design

Date: 2026-12-17. GA4 page views are already wired (`web/src/app/[locale]/layout.tsx`, `NEXT_PUBLIC_GA_ID`).
This adds events for what users do on the site.

## Approach

One typed helper, `web/src/shared/lib/analytics.ts`:

- `track(name, params)` wraps `sendGAEvent("event", name, params)` from `@next/third-parties/google`.
- A typed map `AnalyticsEvents` (event name → params type) is the only list of events, so a misspelt name or a stray field does not compile.
- If `NEXT_PUBLIC_GA_ID` is empty (local dev, test builds), `track` does nothing.
- `track` never throws: an analytics failure must not break the action.
- Params carry only entity ids, types and numbers. Never email, nickname, name or free text.

Events for server actions fire in the mutation's `onSuccess`, after the server confirms, not on click. Client-only actions (share, copy link, quiz finish) fire where they happen.

Rejected alternatives: a global `MutationCache` hook with `meta.event` (non-mutation actions would still need `track`, so there would be two mechanisms) and server-side Measurement Protocol (loses the GA session and traffic source, needs an API secret, far more work).

## Events

| Action | Event | Params | Where |
|---|---|---|---|
| Sign in (Google, Telegram) | `login` | `method` | sign-in view + post-return flush |
| Like a post | `like_post` | `post_id`, `liked` | `features/like-post` |
| Comment / react to a comment | `comment` / `comment_reaction` | `post_id` | `features/comments` |
| Subscribe, notifications on a subscription | `subscribe` / `toggle_notify` | `target_type`, `target_id`, `on` | `features/subscribe` |
| Copy a calculator link | `share` | `method: "copy_link"`, `content_type: "calculator"`, `item_id` (path) | `lib/learn/tools/use-copy-link` |
| Invite a friend (copy or share the referral link) | `invite` | `method: copy \| telegram \| x \| whatsapp` | `features/invite-friends` |
| Daily check-in | `daily_checkin` | — | `features/daily-checkin` |
| Guest: opens the points popover / presses «+15» | `guest_points` | `action: open \| claim`, `place: header \| popover \| menu` | `widgets/points-chip`, ☰ |
| Take a quest | `take_quest` | `quest_id` | `features/take-quest` |
| Buy in the shop | `spend_virtual_currency` | `item_name` (item id), `value`, `virtual_currency_name: "points"` | `features/buy-item` |
| Equip a cosmetic | `equip_item` | `item_id` | `features/equip-cosmetic` |
| Change nickname / avatar | `profile_update` | `field` | `features/edit-nickname`, `features/change-avatar` |
| Link Telegram | `link_account` | `provider: "telegram"` | `features/link-accounts` |
| Place a prediction | `place_prediction` | `market_id` | predictions |
| Finish a quiz | `quiz_complete` | `quiz_id` (game), `score`, `total` | `learn/quiz/quiz-view` |
| Change notification settings | `notification_settings` | — | `features/notification-settings` |

Not tracked on purpose: opening a post (the modal changes the URL to `/posts/<slug>`, and GA4 enhanced measurement counts history changes as page views); post sharing (the site has no post share button); linking X (a redirect, not a mutation); separate learn games (they are the quizzes).

Exact params follow what each call site already has; a call site that lacks an id sends the event without it, never a made-up value.

## Sign-in

Google sign-in leaves the page, so the event cannot fire on click. Before `signIn`, the sign-in view stores the method in `sessionStorage` (`pl_login_method`). A small client component in the locale layout sees an authenticated session with that key, sends `login` and removes the key. Telegram works the same way, so both paths share one code path.

`sign_up` is out of scope: the API does not say whether the user is new.

## Testing

- Unit tests for `track`: no-op without an id, calls `sendGAEvent` with an id, swallows errors.
- Unit test for the login flush: sends once and clears the key; does nothing without the key or without a session.
- Typecheck and build.
- After deploy: check GA4 DebugView / Realtime.
