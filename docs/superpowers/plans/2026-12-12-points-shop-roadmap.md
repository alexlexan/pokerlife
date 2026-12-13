# Очки: магазин, косметика, ачивки — roadmap

Design: Doop canvas «PokerLife — Redesign», page «PokerLife — все экраны (D2)», section «§ 8 Очки»
(https://doop.design/c/xokAQoqFkI?frame=arHZBVq5K_ and the frames next to it):
- `arHZBVq5K_` shop (desktop), `9U6cHfv3WT` shop (mobile);
- `Chd2C9loUs` popover on the points chip in the header;
- `vSeHaMmtJP` cosmetics catalog (34 items), `dcNNcTIh2C` achievements (28).

Prototype flow: https://doop.design/c/xokAQoqFkI/proto?frame=snrvl2H83j (home → chip → popover → shop / achievements / cosmetics / history).

The work is six sub-projects. Each one is its own plan, branch and PR, and ships working software on its own.

| # | Plan | Ships | Depends on |
|---|------|-------|------------|
| 1 | `2026-12-12-points-shop-1-api.md` | Sign-up bonus 15. Catalog in code (tickets, merch, 34 cosmetics). `ShopOrder`, `UserCosmetic`, equip slots on `User`. Buying: prizes with monthly stock (MSK month), account older than 30 days; cosmetics once each, the «Океан» ladder in order. Operator fulfilment `nr-admin shop orders / done / cancel` (cancel refunds). Telegram message to admins on every new order (login bot). | — |
| 2 | points-shop-2-web (to write) | `/shop` page desktop + mobile (tabs scroll to sections, balance + «до билета» progress, «Как заработать» tiles, achievements tile highlighted), buy dialog with reasons when not eligible, «Мои заказы». Points chip popover in the header (earn / spend / progress / «В магазин» / «История очков»). «На что потратить» row on `/predictions`. | 1 |
| 3 | points-shop-3-cosmetics-render (to write) | Equipped frame, nick colour and «Океан» badge drawn everywhere a user is shown: comments, leaderboard, market stakes, header avatar, `/me`. Equip/unequip on `/me` and in the shop. `publicUser()` carries the cosmetics. | 1 (2 for the buy UI) |
| 4 | points-shop-4-comment-likes (to write) | Tech debt from `docs/product/ideas-backlog.md`: `CommentLike`, `Comment.likeCount`, like/unlike API (not own comment, not banned), heart + counter in comments, optimistic update. | — |
| 5a | points-shop-5a-achievements (in progress) | 20 achievements computed from data the site already stores (predictions, daily bonus, quiz, comments + ❤️, friends, follows, profile, bug reports, first 1000, anniversary, secret «Ран гуд»). No GOAT (hidden for now). None of them uses «Взять». Design: `dcNNcTIh2C` desktop, `whC6hHSmBT` mobile. | 4 (likes achievement «Душа компании») |
| 5b | points-shop-5b-quests (owner re-discusses the plan before it starts) | The 6 activity achievements «Читатель», «Зритель», «Болельщик», «Ночная сессия», «Все правила», «Словарь» are **opt-in quests**: a «Взять» button on the card; the site sends activity marks only for quests the user has taken (no limit on how many), counting starts at the moment of taking; after a tier the quest goes on to gold; «Отказаться» any time, progress kept if taken again. Marks via plain `fetch` to `POST /me/activity` with a localStorage retry queue, batched by timer — **no sendBeacon**. Card shows «Взять» / «N / M + Отказаться». A «Засчитано в …» plate on the post/stream/rule/term page only for those who took the quest. «Микс-игрок» stays «скоро» until quizzes for other games exist. Design: the same two frames (cards with «Взять»). | 5a |
| 6 | points-shop-6-subscriptions (later) | Category «Подписки» (solver / tracker / school months) — only once partners exist. Not planned now. | 1, 2 |

## Decisions already made (keep them)

- **Budget:** at most **$500/month** for prizes, up to ~10k users. The whole $500 is the monthly shop stock:
  40×$5, 15×$10, 4×$25, 1×$50. **No leaderboard prizes** (owner removed them).
- **Prices (owner, 2026-12-12, halved once):** tickets/backing $5 / $10 / $25 / $50 = **1 500 / 3 000 / 7 500 / 15 000**;
  merch t-shirt **18 000**, cap **18 000**, hoodie **60 000** (merch is «Скоро» until produced: shown, not buyable).
- Tickets are only for a tournament from **our weekly list**. Issued within 3 days after the order (by the operator).
- Stock resets on the 1st (MSK).
- **Eligibility for prizes:** only an account older than 30 days (owner, 2026-12-12: «пока всё разрешить, ужесточать
  потом»). Telegram, 10+ daily bonuses and one prize a month may come back later. Cosmetics: anyone signed in and not banned.
- **Cosmetics** (34): frames 1–16 (300–4 000), nick colours 17–24 (400–1 500), «Океан» badges 25–34
  (300 → 25 000, bought strictly in order). Prices = `vSeHaMmtJP`.
- **Achievements are earned, never sold.** Total ≈ 5 000 points across all 28.
- **Sign-up bonus 15** (was 100). Check-in stays +10, quiz +10, referral 10%.
- Points can't be bought, withdrawn or transferred (see `2026-12-10-predictions-points-design.md`).
- Example nicknames in mocks and fixtures are English handles (`pokerfox`, `river_rat`).

## Questions for the owner (not blocking plan 1)

- Who picks the tournament for a ticket and how the user tells us their room nickname — a free-text field in the order («ник в руме / турнир»), proposed in plan 2.
