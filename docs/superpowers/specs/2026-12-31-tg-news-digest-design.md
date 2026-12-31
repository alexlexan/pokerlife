# News digest in our Telegram channels — design

Owner decisions, 2026-12-31: instead of every news post in full, each channel gets two digests a day. Replaces the
«Look» and «When» parts of `2026-12-22-tg-news-channels-design.md`; channels, bot, env variables and the choice of posts
(`NEWS_FEED_WHERE`, published; EN without `hideEn`) stay the same.

## What the reader sees

> **Покер к утру: главное**
>
> **WPT Global заморозил около 9 300 аккаунтов**
> Рум подозревает их в использовании ботов или ИИ-подсказок. Около $600 000 вернут тем, кто играл с ними за одними
> столами, а подробный список выплат обещают опубликовать в ближайшее время. Читать →
>
> **В Нью-Йорке открылся первый легальный покер-рум**
> В Resorts World все 23 стола заполнились за 11 минут, в листе ожидания стояло до 386 человек. Места ждут по 2–4 часа,
> хотя дешевле $2/$5 столов нет, а рейк доходит до 10%. Читать →

- Headings: RU «Покер к утру: главное» / «Покер за день: главное»; EN «Poker this morning: top stories» /
  «Poker today: top stories».
- Up to 6 news in full form: bold title, one short paragraph, link «Читать →» / «Read →» to the post on the site.
- More than 6: the rest go below under «Ещё» / «More» as title links only.
- Order: card priority (1 = most important, `newsroom/guides/coverage.md` «Приоритет»), then the older first. No
  priority = after those that have one.
- Image: large preview above the text, from the first news in the order that has a usable image (no videos; EN without
  `mediaHiddenEn`).
- Limit 4096 characters. If the text is longer, items lose their paragraph from the bottom up, then title links are dropped
  from the end; dropped news waits for the next digest.
- No emoji.

## When

- 09:00 and 19:00: RU in `Europe/Moscow`, EN in `America/New_York` (daylight saving included).
- A digest takes every news post not yet sent to that channel: morning — since the evening digest, evening — since the
  morning one.
- No news: nothing is sent. One news: the digest is skipped and the news waits for the next one; there it is sent even
  if it is still alone.
- EN: a post without a translation waits for the next digest.
- News older than 36 h is dropped.
- The api was down at the slot time: the digest is sent up to 3 h late; after that the news goes to the next one.

## The paragraph

- New fields `Post.brief`, `Post.briefEn` (nullable) and `Post.priority` (nullable), sent by the newsroom at publish.
- Card fields `Brief` and `BriefEn` in Notion. The writer writes `Brief` with the post, the translator writes `BriefEn`.
- Rule (one place, `newsroom/guides/tone.md`): one paragraph of 2–3 sentences, up to 300 characters: what happened and
  why it matters, only facts from the post, without repeating the title, no teasing («узнайте, кто…»).
- The publisher checks it as part of the text. The proofreader may edit it (`posts edit`).
- A post without a paragraph (published before this change) goes in with its title and link only.

## After sending (30 days)

- A title, paragraph or image edited on the site: the digest message is rebuilt and edited.
- A hidden, deleted or `hideEn` post disappears from the digest. No news left in it: the message is deleted.
- Order and the set of news do not change otherwise. A digest deleted by hand is not restored.
- Old one-post messages stay in the channels and keep following edits as now.

## Data and code

- New table `ChannelDigest`: `lang`, `slot` (local date + `morning`/`evening`), `chat`, `messageId`, `state`,
  `attempts`, `nextAttemptAt`, `hash`, `sentAt`. Unique `(lang, slot)`: two api instances cannot send the same digest.
- `ChannelPost` gets `digestId` and `position`. Its unique `(postId, lang)` keeps a post from going out twice, including
  posts already sent one by one before the switch.
- `api/src/lib/tgNews/`: `slots.ts` (which slot is due; pure), `digest.ts` (news → message; pure), `publish.ts` (choose,
  claim, send, sync), `bot.ts` unchanged. The cron still ticks every minute.
- Errors as today: refused by Telegram — retry after 5 min, 5 attempts; no answer — not repeated, logged; bot without
  rights — tried again in 10 min. If a digest finally fails, its news goes to the next one, except after «no answer».
- Newsroom: card fields, `buildPostPayload`, `posts edit`, the writer / translator / publisher / proofreader steps.

## Rollout

1. Api: migration, new fields accepted, digest instead of single posts.
2. Notion fields in «Редакция» and «Редакция — ТЕСТ», then the newsroom CLI, guides and agents.
3. First check on a private test channel with a local api, then prod.

## Tests

- `slots`: both time zones, daylight saving, late start, slot already sent.
- `digest`: order, 6 + rest, missing paragraph, escaping, 4096 limit, EN image rules.
- `publish`: 0 / 1 / 2+ news, carry-over, no duplicates, retries, no answer, edits, removal, switch from single posts.
- Newsroom: payload with the new fields, `Brief` length check.

## Not included

Per-digest human approval, a «breaking news» exception that goes out at once, statistics of clicks.
