---
description: Manage a Telegram channel of the newsroom — add (player/media/streamer, Hendon Mob, backfill), remove, move to another owner.
argument-hint: "add @channel [hendonmob-url | name] [--backfill N] | remove @channel | move @channel <player|media> [--with-posts]"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md` и следуй ему. `<канал>` — username без `@`, в нижнем регистре.

## add @канал [ссылка Hendon Mob | имя] [--backfill N]
0. Канал уже привязан? Ищи `tgChannel` = `<канал>` в `NR players index` и `NR media-sources list`. Привязан к другому владельцу → покажи кому и спроси (может, нужен `move`).
1. `NRA tg info <канал> --avatar` — канал читается через TG-сессию, **Chrome не открывай**. Ответ: `title`, `about` (описание), `subscribers`, `lastMessageId` (ID последнего сообщения), `broadcast` (`false` — это группа, не канал: спроси владельца), `avatarUrl` (уже на нашем CDN и в медиатеке с тегом `avatar`; `null` — у канала нет фото). Ошибка «not found» / «is not a channel» → покажи владельцу и остановись.
2. Определи тип по `title` и `about` (+ слова владельца в аргументах): **игрок** (личный канал, пишет о себе, его игра, его турниры), **медиа** (новости, много игроков), **стример** (анонсы эфиров) — стример = игрок со ссылками Twitch/YouTube. Неясно → спроси владельца.
3. **Игрок:**
   - Ищи в `NR players index` по `hendonmobId` (n из ссылки HM `player.php?a=r&n=…`, если она дана) и по имени (nameEn, nameRu, aliases). Нашёлся по `hendonmobId` — это он (даже если имя в базе другое). По `hendonmobId` нашёлся один игрок, а по имени — другой → это дубль: покажи обоих, предложи `/player merge`, ничего не меняй. По имени нашёлся игрок с другим `hendonmobId` → покажи и спроси.
   - Есть в `NR players index` → дополняем его (недостающие поля — `NR players update`, ники — в `aliases`, не затирая текущие). Нет → запусти `data-desk` с заданием «имя: data-desk-cmd; сделай только: найди игрока <имя/ссылка HM> на Hendon Mob (по ссылке; без ссылки — поиском, выбирай по стране и фото, два похожих → верни обоих, не выбирай и ничего не создавай), создай через `NR players upsert` (шаг 10 раздела C, без проверки порога) с nameEn, nameRu, aliases (ники из канала: <список>), country, region, city (если указан), hendonmobId, hendonmobUrl, статистикой и рангами (totalLive, bestCash, hmAllTimeRank, hmCountryRank, gpiRank), isActive, lastActiveAt; загрузи **полную** историю результатов за все годы, live и online (`players results-add`, пачками ≤500), фото через `NR media upload … --player <slug> --tag portrait` и `players update {photoUrl: url из ответа}`. Верни slug». Два кандидата в отчёте → спроси владельца и перезапусти с выбранным.
   - Позиция чтения — **до** привязки (без позиции первый же опрос заберёт до 50 последних постов): `NRA tg position <канал> --set <lastMessageId − N>` (N из `--backfill`, по умолчанию 10).
   - `NRA channels add --json '{"username":"<канал>","playerSlug":"<slug>"}'`.
   - Ссылки Twitch/YouTube из описания канала → `NR players update <slug> --json '{"twitchChannel":"<логин Twitch, без URL>","youtubeChannel":"<полный URL канала YouTube>"}'`.
4. **Медиа:** режим `VERBATIM` (пишет сам, тексты оставляем как есть) или `REWRITE` (пересказывает чужие новости — переписываем в нашем тоне); сомнение → спроси. Аватар — `avatarUrl` из шага 1 (отдельно ничего не загружай; `null` → поле не передавай). Позиция чтения — **до** привязки: `NRA tg position <канал> --set <lastMessageId − N>` (N из `--backfill`, по умолчанию 10). Затем `NRA channels add --json '{"username":"<канал>","mediaSource":{"slug":"<латиница>","name":"<title>","description":"<about, без рекламы>","mode":"…","avatarUrl":"<avatarUrl>"}}'` (существующий slug — источник обновится и снова станет активным).
5. Проверь позицию чтения: `NR tg position <канал>` — должна быть `<lastMessageId − N>`.
6. Отчёт по operator.md.

## remove @канал
Покажи владельца канала (`tgChannel` в `NR media-sources list` / `NR players index`), спроси подтверждение, затем `NRA channels remove <канал>` (у игрока снимается канал, медиа-источник становится неактивным). Опубликованные посты остаются.

## move @канал <игрок|медиа> [--with-posts]
Сначала покажи текущего владельца (`tgChannel` в `NR players index` / `NR media-sources list`) и нового, с `--with-posts` — сколько постов переедет (прежний владелец-игрок: `NR players get <slug>` → `postsCount`, посты канала — со slug `tg-<channelId>-…`; у медиа-источника числа в CLI нет — так и скажи), и спроси подтверждение. Затем как `add` для нового владельца (шаг 1 — `title`/`about`/`avatarUrl`, затем шаги 3–4, без позиции чтения). С `--with-posts` — добавь в `channels add` `"movePosts":true` и `"tgChannelId":"<числовой id канала>"`. Где взять id: slug TG-постов канала имеет вид `tg-<channelId>-<messageId>` — найди пост канала у прежнего владельца-игрока (`NR players get <slug>` → `posts`) или карточку канала (`NR cards list --flow tg --limit 100` → поле `tg.channelId`); проверь `NR posts get <slug>` → `tgChannelId`. Не нашёл — спроси владельца или перенеси без постов. Позицию чтения не трогай.
