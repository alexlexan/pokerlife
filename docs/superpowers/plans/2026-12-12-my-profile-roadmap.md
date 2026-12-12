# «Мой профиль» — roadmap

Design: Doop canvas «PokerLife — Redesign», section «07 Мой профиль» (page D2,
https://doop.design/c/xokAQoqFkI?frame=5Nm0RY-e6L and the frames next to it): «Профиль», «Мои прогнозы»,
«Подписки», each desktop + mobile.

The section is five independent sub-projects. Each one is its own plan, its own branch and PR, and ships
working software on its own. Order = dependencies + value.

| # | Plan | Ships | Depends on |
|---|------|-------|------------|
| 1 | `2026-12-12-my-profile-1-nickname-avatar.md` | `/me` page with the tab bar; nickname (30-day cooldown) and avatar upload; nickname/avatar shown instead of the Google name in comments, leaderboard and market stakes; header avatar links to `/me` | — |
| 2 | my-profile-2-predictions-referral (to write) | tab «Мои прогнозы»: stats, own markets (open/closed/resolved), points history; referral link `/r/<nickname>`, 10% of the points the friend **earns**, «Рефералы» stat | 1 (link uses the nickname) |
| 3 | my-profile-3-subscriptions (to write) | tab «Подписки»: list with filters/search, follow/unfollow, per-subscription bell; following stream channels (streamers who are not players); recommendations | 1 |
| 4 | my-profile-4-linked-accounts (to write) | «Аккаунты»: sign in with Telegram (Login Widget) and link it; link X (OAuth 2.0); `User.googleId` becomes optional; account merge rules | 1 |
| 5 | my-profile-5-notifications (to write) | «Уведомления»: channels (Telegram bot first, then web push; e-mail digest last), quiet hours, per-block and per-subscription switches; senders: stream went live (streams cron), new post of a followed player/media (post publish) | 3 (bells), 4 (Telegram link for the bot) |

## Decisions already made (keep them)

- **Referral:** the inviter gets 10% of the points the invited friend *earns*: `CHECKIN`, `QUIZ`, and the
  profit of a won prediction (`PAYOUT − stake`). Nothing for the friend's `SIGNUP`, `REFUND`, `ADJUST`, stakes.
  **No bonus for bringing a friend** (owner: «будут спамить»). Nothing is taken from the friend. Only direct
  referrals (no levels). Banned inviter or banned friend → no share.
- Nickname: lowercase `a-z 0-9 _`, 3–20, starts with a letter, unique; first set free, then once per 30 days.
- Public name everywhere = nickname, else the Google name through `publicName()` (moderation).
- The page is personal: `/me/*` is `noindex`, guests are sent to sign in.

## Questions for the owner before plans 4–5 (not blocking 1–3)

- Telegram bot: create it in @BotFather (name like `@PokerLifeBot`) and put the token in the env files
  (owner-only files). The same bot serves the Login Widget (domain set via `/setdomain`).
- X login needs an X developer app (OAuth 2.0 client id/secret, callback URL on our domain).
- E-mail digest needs a sending service (domain, DKIM). Proposal: skip e-mail in plan 5, add later.
