# News in our Telegram channels — design

Owner decisions, 2026-12-22: the site's «Новости» go to Telegram in full (not a teaser); RU → `@pokerloop_ru`, EN → `@pokerloop`.

- **What:** posts of the news feed only (`NEWS_FEED_WHERE`: `origin != TG`), published, with title and text in the
  channel's language. EN skips `hideEn` posts and `mediaHiddenEn` images.
- **Look:** a text message (limit 4096; a photo caption is limited to 1024 and most news is longer) with the image as a
  large link preview above the text: bold title, full text, photo credit, «PokerLoop» link to the post. No emoji.
- **When:** the api checks every minute; at most one new post per channel every 10 minutes, oldest first. The first run
  stores the start time per channel (`Config` `tgnews:since:<lang>`): older news is never sent. News that waited over
  24 h is dropped.
- **After sending (30 days):** text/image edits are applied to the message; a post hidden, deleted or turned `hideEn` is
  removed from the channel and never sent again. A message the owner deleted by hand is not restored.
- **No duplicates:** `ChannelPost` has one row per post and channel, created before the request. An error answered by
  Telegram is retried after 5 min, 5 attempts at most. No answer (timeout, crash) = the message may be out: not retried.
  Bot not in the channel / no rights: nothing is spent, tried again in 10 min.
- **Config:** api env `TELEGRAM_NEWS_RU`, `TELEGRAM_NEWS_EN` (`@channel`) + `TELEGRAM_BOT_TOKEN`; unset = off. The bot is
  a channel admin with post, edit and delete rights.
- **Code:** `api/src/lib/tgNews/` (message, Bot API client, publisher), `api/src/jobs/tg-news-cron.ts`.
