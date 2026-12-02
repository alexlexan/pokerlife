# Редакция PokerLife: AI-агенты

Дата: 2026-11-30
Статус: дизайн согласован в брейншторме, ждёт ревью спеки
Схема для просмотра: https://claude.ai/artifact/FGooBLESKUz8rrhBjc4MjF

## Цель

Система отдельных агентов, которая сама наполняет сайт: находит новости, переписывает их в нашем тоне, подбирает картинки, модерирует Telegram игроков, переводит RU↔EN, ведёт календарь серий и статистику игроков и публикует. Каждый агент отвечает за одну задачу, и его правила можно править отдельно от остальных.

## Ключевые решения

| Решение | Выбор |
|---|---|
| Где работают | Локально в Claude Code: субагенты `.claude/agents/*.md` и команда-оркестратор `/newsroom` |
| Запуск | Вручную `/newsroom [этап]`, при желании `/loop 30m /newsroom` |
| Доступ к сайтам | **Только Chrome** (claude-in-chrome MCP). Никаких WebFetch и curl для чтения сайтов |
| Доступ к Notion и API | Только через свой CLI `parser/src/newsroom/` со строгими полями и статусами |
| Ключ агентов | Отдельный `AGENT_SECRET` (заголовок `x-agent-secret`) только для эндпоинтов `/agent/*`. Не совпадает с `SYNC_SECRET` parser'а. Значение лежит в локальном `parser/.env` и читается CLI, агенты его не видят |
| Публикация на сайт | publisher публикует сразу через `POST /agent/posts`. Агенты могут править и снимать посты через `PATCH /agent/posts/:slug`. Серверный `syncNotionToDB` и `POST /posts/sync` удаляются |
| Публикация | Полностью автономно. Человек заходит в Notion раз в день или в неделю: исправимое агенты дорабатывают сами, в `review` только случаи из `escalation.md` |
| Связь агентов | Конвейер через статусы карточек в Notion: агент берёт карточки в своём входном статусе и переводит в следующий |
| Картинки в S3 | Агент находит картинку в Chrome и отдаёт прямой URL; `media upload <url>` скачивает файл и кладёт в S3 |
| Игроки поста | Несколько игроков на пост (таблица `PostPlayer`) |
| Hendon Mob | По договорённости с владельцем. Берём только нужное (см. «Охват»), без массовой выгрузки |
| Старые скрейперы | `parser/src/scraper/hendonmob.ts`, `import-events.ts`, `import-local.ts`, `seed.ts`, `scheduler.ts` удаляются, их заменяет data-desk |

## Потоки

**WEB (переписываем):** сайт → `scout` → `found` → `editor` → `assigned` → `writer` → `written` → `photo-editor` → `illustrated` → `translator` → `translated` → `publisher` → `published` | `review`.

**ДАННЫЕ:** PokerDiscover + Hendon Mob → `data-desk` → API (серии, турниры, игроки, результаты). Поводы для постов (старт серии, крупный кэш нашего игрока) создаются как карточки `found` и идут в WEB-поток через editor.

**TELEGRAM (как написано):** канал → parser (уже работает) → `draft` → `tg-moderator` → `approved` → `translator` → `translated` → `publisher` → `published` | `review`. Каналы медиа с `MediaSource.mode = REWRITE` tg-moderator отдаёт в WEB-поток как `found`.

`rejected` можно получить у editor, tg-moderator и publisher. Карточка сохраняется с причиной в `AgentLog`.

publisher вызывает `cards publish <id>`: CLI собирает пост из карточки, отправляет в `POST /agent/posts`, ставит карточке статус `published` и записывает `PostSlug`. Посты попадают в БД **только** через `/agent/posts`.

Правка опубликованного: карточку переводят в `ready` (вручную в Notion или агентом), и publisher при следующем запуске повторно публикует её через `cards publish`. По `notionPageId` это upsert, то есть обновление того же поста. Снять с сайта: `posts hide <slug>`, при этом карточка получает статус `rejected` с причиной.

## Агенты

| Агент | Вход → выход | Инструменты | Правила |
|---|---|---|---|
| `scout` ×N | конфиг сайта → `found` | Chrome, CLI | Один код, конфиг на сайт в `newsroom/sources/<site>.md`. Берёт только новое (память в `Config` `scout:<site>`). Фильтр по `coverage.md`. Сохраняет заголовок, URL, краткое содержание, og:image, упомянутых игроков (сверка с `players index` по алиасам). Сайт недоступен: запись в журнал, обход продолжается |
| `data-desk` | PokerDiscover, Hendon Mob → API + `found` | Chrome, CLI | См. «Охват». Раз в день. Сам добавляет активных игроков. Поводы: старт серии из охвата через 7 дней; кэш нашего игрока от $50K или финальный стол |
| `editor` | все `found` + опубликованное за 72 ч → `assigned` / `rejected` | CLI | Склеивает дубли в одну карточку с несколькими `SourceUrls`. Ставит рубрику, игроков, серию, приоритет. Не больше `MAX_POSTS_PER_RUN` (по умолчанию 10) |
| `writer` ×N | `assigned` → `written` | Chrome, CLI | Перечитывает первоисточник. Пишет своими словами на RU по `tone.md`. Только факты из источников. Заголовок + текст |
| `photo-editor` ×N | `written` → `illustrated` | Chrome, CLI | Порядок: картинка из оригинала → медиатека (`media find`) → поиск фото игрока или события в Chrome → генерация (только без лиц реальных людей). Всё найденное: `media upload` + `media add` с источником и тегами |
| `tg-moderator` ×N | `draft` → `approved` / `rejected` / `review` | CLI | Текст не меняет. В `review` только случаи из `escalation.md`. Режет по `spam-rules.md`: реклама румов и казино, промокоды, рефералки, репосты, одинаковые посты в разных каналах, пустышки. Ставит рубрику и игроков |
| `translator` ×N | `illustrated`, `approved` → `translated` | CLI | Оригинал не трогает, пишет второй язык (WEB: RU→EN; TG: в сторону недостающего). Термины по `glossary.md`, имена в форме `nameEn`/`nameRu` из базы |
| `publisher` | `translated`, `ready` → `published` / `review` | CLI | Одинаково строг к WEB и TG. Чеклист: оба языка; картинка (WEB); хотя бы один игрок или серия; нет рекламы; нет дубля с `recent`; факты совпадают с источником (WEB). Проблему исправимую возвращает на нужный этап (см. «Минимум ручной работы»), после 2 возвратов `rejected`. В `review` только случаи из `escalation.md`. Публикует через `cards publish` |

Параллельно запускаются scout, writer, photo-editor, tg-moderator и translator, не больше 5 одновременно; у каждого агента в Chrome своя вкладка. editor и publisher работают в одном экземпляре, потому что им нужна вся картина.

### Оркестратор `/newsroom`

Этапы по порядку: scout → data (если с прошлого запуска data прошло больше 24 ч) → editor → writer → tg → photo → translate → publish. Аргумент запускает один этап: `/newsroom scout|data|editor|write|tg|photo|translate|publish`. В конце печатает сводку: сколько карточек на каждом статусе, какие сайты не открылись, что ушло в `review`.

## Минимум ручной работы

Цель: человек открывает Notion раз в день или раз в неделю. Агенты решают сами, `review` — редкое исключение.

**Сомнение разбирается внутри конвейера, а не у человека.** Publisher, найдя проблему, возвращает карточку на нужный этап с причиной в `ReviewReason`:
- нет картинки → `written` (photo-editor ещё раз);
- плохой или неполный перевод → `illustrated` / `approved` (translator ещё раз);
- факт не сходится с источником, рекламный тон, слишком длинно → `assigned` (writer переписывает, причину видит в журнале).

Счётчик `Attempts` (number) растёт при каждом возврате. После 2 возвратов карточка уходит в `rejected`. Пропустить хорошую новость дешевле, чем отвлекать человека.

**Что идёт в `review` (только это, правила в `guides/escalation.md`):**
- Обвинения в адрес реального человека: читинг, мошенничество, суд, арест, долги.
- Источники противоречат друг другу в ключевом факте (кто выиграл, сумма), и сверка в Chrome не помогла.
- Смерть, болезнь, личная жизнь игрока.
- Контент от самого PokerLife или о нём.

Всё остальное агент решает сам: публикует или отклоняет.

**`review` не копится вечно.** Карточка ждёт решения 7 дней (`REVIEW_TIMEOUT_HOURS`, по умолчанию 168), чтобы её застал и еженедельный заход. Потом уходит в `rejected` с причиной «нет решения», и через 7 дней её удаляет обычная чистка.

**Сводка вместо походов в Notion.**
- В конце каждого `/newsroom` в терминал печатается короткий отчёт.
- Отдельная страница Notion **«Сводка»** (не карточка, не удаляется чисткой) переписывается после каждого запуска:
  - что опубликовано за сутки и за неделю (заголовки со ссылками на сайт);
  - что ждёт решения в `review`;
  - топ причин отклонения;
  - сайты, которые не открылись;
  - новые игроки в базе.
- Раз в неделю (первый запуск после понедельника 00:00) editor добавляет в сводку блок **«Предложения по правилам»**: что стоит поправить в `tone.md`, `coverage.md`, `spam-rules.md`, `glossary.md` по итогам недели (частые отклонения, повторяющиеся возвраты). Сами файлы агенты не меняют. Ты соглашаешься в чате, правку вносит Claude.

## Управляющие команды

Slash-команды Claude Code в `.claude/commands/`. Аргументы в свободной форме. Команда сама собирает данные (Chrome) и пишет через CLI → `/agent/*`. В конце отчёт: что создано, что найдено, в чём агент не уверен. При неоднозначности (два кандидата на Hendon Mob, непонятно, игрок это или медиа) агент спрашивает в чате, а не угадывает.

### Каналы и игроки

**`/channel add @канал [ссылка Hendon Mob | имя] [--backfill N]`**
1. Открывает `t.me/s/<канал>` в Chrome: описание, аватар, последние посты, ID последнего сообщения.
2. Определяет тип: игрок, медиа или стример. Для медиа выбирает `mode`: `VERBATIM` или `REWRITE`.
3. Игрок: находит на Hendon Mob (по ссылке, иначе поиском по имени из канала; выбор по стране и фото). Создаёт `Player`: `nameEn`, `nameRu`, `aliases` (ники из канала), `country`, `region`, `city`, статистика, ранги, полная история результатов (один раз), фото в медиатеку и в `photoUrl`, `twitchChannel` и `youtubeChannel` из описания канала. Ставит `tgChannel`. Если игрок уже есть, только дополняет и привязывает канал.
4. Медиа: создаёт или обновляет `MediaSource` (`name`, `tgChannel`, `avatarUrl`, `description`, `mode`).
5. Отправная точка чтения: `tg:<канал> = последний ID − N` (по умолчанию N = 10). Без этого parser заберёт последние 50 сообщений.

**`/channel remove @канал`**: снимает `tgChannel` у игрока или `active = false` у медиа. Опубликованное остаётся.

**`/player add <имя | ссылка HM>`**: шаг 3 без канала.
**`/player refresh <игрок>`**: статистика, новые результаты, ранги, фото.
**`/player alias <игрок> <ник>`**: добавить алиас.
**`/player merge <оставить> <удалить>`**: переносит посты, `PostPlayer`, результаты, подписки, stories, streams, алиасы; второй игрок удаляется.
**`/player photo <игрок> [url]`**: новый аватар по ссылке или поиском в Chrome, через медиатеку.
**`/backfill players`** (разово): у существующих игроков заполнить `aliases`, `region`, ранги, `externalId` у результатов (сопоставлением с Hendon Mob).

### Обновления (данные появились позже)

Общий принцип: любую сущность можно дополнить или исправить командой, агент сам подтягивает всё, что из этого следует.

**`/player update <игрок> <что угодно свободным текстом>`** — общая команда. Примеры и что делает агент:

| Случай | Пример | Что происходит |
|---|---|---|
| Узнали Telegram игрока | `/player update kuznetsov tg @nikita_poker` | То же, что `/channel add @nikita_poker` для существующего игрока: открывает канал, дополняет алиасы, Twitch и YouTube из описания, ставит отправную точку чтения (последние 10) |
| Канал сменился | `/player update kuznetsov tg @new` | Старый канал отвязывается, позиция чтения нового ставится заново |
| Узнали Hendon Mob | `/player update kuznetsov hm <ссылка>` | Ставит `hendonmobId`, тянет статистику, ранги и полную историю результатов (по `externalId`, без дублей с уже внесёнными вручную: совпадение по дате, турниру и месту) |
| Ошиблись с Hendon Mob | `/player update kuznetsov hm <другая ссылка>` | Результаты, пришедшие со старой ссылки, удаляются, загружаются новые |
| Стримы | `/player update kuznetsov twitch <ник>`, `youtube <ссылка>` | Поля игрока |
| Имена, ники, страна, город, био | `/player update kuznetsov ru "Никита Кузнецов"`, `alias "Иннер"` | Поля игрока; био RU и EN агент может написать сам по данным, если попросить |
| Фото | `/player update kuznetsov photo <url>` | Через медиатеку |

**`/channel move @канал <игрок | медиа>`**: канал был заведён как медиа, а это игрок (или наоборот). Канал переезжает. С флагом `--with-posts` уже опубликованные посты канала тоже переходят к новому владельцу. Позиция чтения не сбрасывается.

**`/media update <медиа> <что изменить>`**: имя, аватар, описание, `mode` (VERBATIM ↔ REWRITE).

**`/series update <серия> <что изменить>`**: даты, гарантия, площадка, ссылка на PokerDiscover или Hendon Mob (после новой ссылки агент перечитывает расписание), `tier`.

**`/source edit <site> <что изменить>`**: правка конфига источника. После правки агент делает пробный обход.

### Серии

**`/series add <ссылка PokerDiscover | название>`**: серия с расписанием (`tier` по `coverage.md`), обложка через photo-editor.
**`/series live <серия> [on|off]`**: `Festival.liveCoverage = true`. Пока флаг включён, каждый `/newsroom` запускает скаутов live-репортажей (PokerNews live, Triton) по этой серии: глубокие проходы наших игроков, финальные столы, `playersLeft`. Выключается сам, когда серия закончилась.
**`/series wrap <серия>`**: итоговый пост (победители, наши игроки, призовые). Data-desk делает это сам после окончания серии из охвата; команда — ручной запуск.

### Источники

**`/source add <url>`**: агент открывает сайт в Chrome, находит ленту и способ отличить новые статьи, пишет `newsroom/sources/<site>.md`, делает пробный обход без записи в Notion и показывает 5 найденных новостей с оценкой, проходят ли они охват.
**`/source pause|resume|remove <site>`**: флаг `status` в файле источника.
**`/source check`**: открывается ли каждый источник, сколько находок за 7 дней, сколько из них опубликовано.

### Посты

**`/post <url | текст> [игрок]`**: карточка `found` с `Priority = 5`, и для неё сразу прогоняется весь конвейер.
**`/post edit <slug> <что поправить>`**: агент правит RU и EN в карточке (или создаёт карточку из поста, если старая удалена чисткой) и публикует заново.
**`/post hide <slug> [причина]`**: `published = false`.
**`/post backfill-en`** (разово): перевод старых постов без `textEn` пачками через translator, с публикацией через `PATCH /agent/posts/:slug`.

### Позже (не в первой версии)

`/rules` (предложения недели и правка guide-файлов), `/newsroom status`, `/comments` и агент модерации комментариев (разбор скрытых по жалобам, нужен `/agent/comments`).

### Что нужно для команд

- API: `POST /agent/channels` (привязать канал к игроку или к `MediaSource`; если канал уже у другого владельца, отвязывает его; `movePosts: true` переносит посты), `DELETE /agent/channels/:username`, `PATCH /agent/players/:slug` (все поля игрока, включая `tgChannel` и `hendonmobId`), `DELETE /agent/players/:slug/results?source=HENDONMOB`, `PATCH /agent/media-sources/:slug`, `POST /agent/players/merge`, `PATCH /agent/festivals/:slug` с `liveCoverage`.
- `PlayerResult.source` (`HENDONMOB | MANUAL`), чтобы при смене ссылки на Hendon Mob удалять только пришедшие оттуда результаты.
- Prisma: `Festival.liveCoverage Boolean @default(false)`.
- Parser: состояние чтения хранится по ключу на канал (`Config` `tg:<username>`) вместо общего JSON `tg_poll_state`. Иначе запись команды и сохранение parser'а затирают друг друга. При старте parser один раз переносит старый JSON в новые ключи.

## Охват (`newsroom/guides/coverage.md`)

| | Мир | СНГ |
|---|---|---|
| Серии | Белый список: Triton (все этапы, вся Азия), WSOP (Las Vegas, Europe, Paradise), EPT, WPT (World Championship и крупные этапы), APT, PokerGO Tour, PGT. Остальные: гарантия ME от $1M или хайроллеры от $25K | **Все серии** |
| Игроки | Активные любой страны: за 12 месяцев финальный стол или кэш от $100K в серии из белого списка | **Все активные** |

Новость берём, если она про игрока из базы или про серию из охвата. Плюс громкие события: скандалы, рекорды, ТВ-шоу (High Stakes Poker и т. п.).

**Hendon Mob: только это.**
- Игроки из базы с `hendonmobId`: сводка (заработок, лучший кэш, рейтинги) и новые результаты с последней проверки. Полная история один раз, при добавлении игрока.
- Фестивали из нашего календаря: победители и места наших игроков после окончания.
- Поиск `hendonmobId` нового игрока.

**PokerDiscover:** список серий `/series` и вкладка Tournaments у серий из охвата.

## Источники (проверены в Chrome 2026-11-30)

- **RU, берём:** GipsyTeam `/news`, Poker.ru `/novosti-pokera`.
- **RU, слабые:** sport.ua (покер), PekarStas (рубрика «Обучение»).
- **EN, берём:** PokerNews, CardPlayer `/poker-news`, Poker.org, Triton `tritonpokerseries.com/news/headlines`.
- **EN, слабые:** Hendon Mob News, PokerGO News, Pokerfuse.
- **Отклонены:** Pokeroff, PokerOnlineRus (реклама румов), sports.ru и Championat (разделы заброшены), cardplayer.ru (домен продаётся), HighStakesDB (SEO-мусор).
- **Недоступны в Chrome:** wsop.com (блок расширения), WPT news (ошибка страницы), PokerStars Live и PokerStrategy (не загружаются). Их новости берём из PokerNews и CardPlayer.
- Недостающие до 10 RU-источники добираем Telegram-каналами медиа с `mode = REWRITE`.

## Данные

### Prisma

| Модель | Изменения |
|---|---|
| `Post` | `origin` enum `TG \| WEB \| DATA` (default TG); `title String?`, `titleEn String?`; `sourceUrls String[]`; `imageCredit String?`; `festivalId String?` и `eventId String?` (relations, SetNull); `players PostPlayer[]`. Slug для WEB/DATA: из `title` транслитом + короткий суффикс; TG оставляем `tg-<channel>-<msg>` |
| `PostPlayer` 🆕 | `postId`, `playerId`, `@@id([postId, playerId])`, cascade. `Post.playerId` остаётся как «главный» игрок (автор TG-поста) |
| `MediaAsset` 🆕 | `id`, `url` (S3), `sourceUrl?`, `credit?`, `kind` enum `PHOTO \| GENERATED`, `playerId?`, `festivalId?`, `tags String[]`, `width?`, `height?`, `usedInPostIds String[]`, `createdAt`. Индексы по `playerId`, `festivalId` |
| `Player` | `aliases String[]`; `region` enum `CIS \| OTHER`; `isActive Boolean @default(true)`; `lastActiveAt DateTime?`; `hmAllTimeRank Int?`, `hmCountryRank Int?`, `gpiRank Int?`; `media MediaAsset[]`; `postLinks PostPlayer[]` |
| `PlayerResult` | `externalId String? @unique`; связь `eventId` уже есть, начинаем заполнять |
| `Festival` | `sourceUrl String?`, `hendonmobId String? @unique`, `venue String?`, `tier` enum `WHITELIST \| THRESHOLD \| CIS` |
| `Event` | `externalId String? @unique`, `gameType String?`, `guarantee Float?`, `flight String?`, `reEntry Boolean?` |
| `MediaSource` | `mode` enum `VERBATIM \| REWRITE` (default VERBATIM) |

Все поля необязательные или с default: миграция не ломает существующие данные.

### Notion: «Редакция» (существующая база контента, переорганизованная)

Одна база для обоих потоков. Карточки в Notion — это рабочий стол: опубликованные посты живут в БД, поэтому удаление карточки ничего не ломает на сайте, а проверка дублей с опубликованным идёт по `GET /agent/recent` из БД.

**Свойства (только метаданные, чтобы таблица читалась):**

| Свойство | Тип | Что |
|---|---|---|
| `Title` | title | Заголовок RU (для TG: первые 80 символов текста) |
| `TitleEn` | rich_text | Заголовок EN (пишет translator) |
| `Status` | select | `draft`, `found`, `assigned`, `written`, `illustrated`, `approved`, `translated`, `ready`, `published`, `review`, `rejected` |
| `Flow` | select | `web`, `tg`, `data` |
| `Category` | select | рубрики сайта |
| `Players` | multi_select | slug игроков |
| `Festival` | rich_text | slug серии |
| `Priority` | number | 1–5 от editor |
| `Source` | url | главный источник (остальные в теле) |
| `Image` | url | выбранная картинка (S3) |
| `ReviewReason` | rich_text | почему `review` или `rejected` |
| `PostSlug` | rich_text | slug на сайте после публикации |
| `LockedBy`, `LockedAt` | rich_text, date | блокировка от двойной обработки |
| `Attempts` | number | сколько раз publisher возвращал карточку на доработку |
| TG-поля | rich_text, date | `TgMessageId`, `TgChannelId`, `PlayerSlug`, `MediaSourceSlug`, `MediaUrls`, `TgDate`: parser пишет как сейчас |

Title-свойство `Text` переименовывается в `Title`. Checkbox `Published` удаляется. Старые карточки без секции `## RU` CLI читает по первому абзацу тела.

**Тело страницы (то, что видно, когда открываешь карточку):** блоки под фиксированными заголовками, CLI читает и пишет их по заголовку.

```
## RU            текст на русском (без лимита 2000: CLI пишет несколькими абзацами)
## EN            перевод
## Источники     список ссылок
## Медиа         картинки (image-блоки) + подпись/кредит
## Журнал        строки «ISO-время · агент · действие · причина», дописываются в конец
```

**Виды (views):**
1. **Нужно моё решение** — `Status = review`, сортировка по дате. Главный вид для тебя.
2. **Конвейер** — доска (board) по `Status`.
3. **Опубликовано** — `Status = published`, свежие сверху.
4. **Отклонено** — `Status = rejected` с `ReviewReason`.
5. **Telegram** и **Новости** — таблицы с фильтром по `Flow`.

Свойства и варианты select создаёт и проверяет команда `newsroom notion setup` (идемпотентно). Виды публичный API Notion создавать не умеет: их настраиваем один раз руками по списку выше (или агентом через Chrome).

**Чистка:** `newsroom notion cleanup` в конце каждого `/newsroom` сначала переводит `review` старше `REVIEW_TIMEOUT_HOURS` в `rejected`, потом удаляет (в корзину Notion, там они хранятся ещё 30 дней) все карточки, у которых `last_edited_time` старше 7 дней, в любом статусе, кроме `review`. Срок задаётся `NOTION_RETENTION_DAYS` (по умолчанию 7). В сводке запуска пишется, сколько удалено.

**Лимиты Notion:** CLI ограничивает себя до ~3 запросов в секунду на все параллельные процессы (общий токен-бакет в файле-локе) и повторяет запрос при 429 с учётом `Retry-After`.

### API агентов: `/agent/*`, только с `x-agent-secret`

Новый роутер `api/src/routes/agent/`, middleware `requireAgentSecret` (как `requireSyncSecret`: `timingSafeEqual`, проверка длины, 401 без подробностей). Переменная `AGENT_SECRET` в `api/.env`, в корневом `.env` для docker-compose и в `.env.example`; в локальном `parser/.env` для CLI. Публичные GET-эндпоинты сайта не меняются.

| Эндпоинт | Что |
|---|---|
| `POST /agent/posts` 🆕 | Создать или обновить пост, upsert по `notionPageId`; старые TG-посты сначала ищутся по TG-slug. Поля: `origin`, `title(En)`, `text(En)`, `category`, `mediaUrls`, `sourceUrls`, `imageCredit`, `playerSlugs[]`, `mainPlayerSlug?`, `mediaSourceSlug?`, `festivalSlug?`, `eventSlug?`, `tgChannelId?`, `tgMessageId?`, `date?`. Возвращает `slug` |
| `PATCH /agent/posts/:slug` 🆕 | Частичная правка тех же полей плюс `published` (`false` снимает пост с сайта) |
| `GET /agent/posts/:slug` 🆕 | Пост целиком, включая снятые, для правок |
| `GET /agent/recent?hours=72` 🆕 | slug, origin, title, первые 200 символов текста, игроки, sourceUrls, дата |
| `GET /agent/players` 🆕 | slug, nameEn, nameRu, aliases, country, region, isActive, hendonmobId |
| `POST /agent/players` 🆕 | Upsert игрока по `hendonmobId`: имена, aliases, region, ранги, isActive, lastActiveAt, фото |
| `PATCH /agent/players/:slug` 🆕 | Правка игрока (алиасы, nameRu, активность) |
| `POST /agent/players/:slug/results` 🆕 | Upsert результатов по `externalId`, ничего не удаляет; `eventSlug` необязателен |
| `POST /agent/festivals` 🆕 | Upsert серии с турнирами: sourceUrl, hendonmobId, venue, tier; события по `externalId` с gameType, guarantee, flight, reEntry |
| `PATCH /agent/festivals/:slug` 🆕 | Статус, итоги, playersLeft |
| `GET /agent/media`, `POST /agent/media` 🆕 | Поиск в медиатеке (`player`, `festival`, `tag`) и регистрация картинки |
| `GET`/`PUT /agent/state/:key` 🆕 | Память скаутов и отправная точка чтения TG-каналов (таблица `Config`) |
| `POST /agent/channels`, `DELETE /agent/channels/:username` 🆕 | Привязка TG-канала к игроку или `MediaSource` |
| `POST /agent/players/merge` 🆕 | Склейка дублей игроков |

Удаляются: `POST /posts/sync` (и `api/src/routes/sync.ts`), `POST /players/scrape`, `POST /players/scrape/results`, `POST /festivals/sync`, `POST /events/sync` вместе со старыми скрейперами. Под `SYNC_SECRET` остаются эндпоинты, которые нужны работающему на сервере parser'у: TG-каналы, stories, streams, config.

`parser/src/notion/client.ts`: `getReadyPosts`, `markAsPublished` и цикл `syncNotionToDB` в `parser/src/index.ts` удаляются. На сервере parser только забирает TG-сообщения в Notion. Чтение карточек переезжает в CLI. `createNotionPost` пишет текст сообщения в тело под `## RU` (или `## EN`, если сообщение на английском), транскрипцию кружков туда же отдельным абзацем, `Flow = tg`, `Status = draft`.

### CLI `parser/src/newsroom/` (npm-скрипт `newsroom`)

`cards list --status <s> [--flow] [--limit]` · `cards get <id>` · `cards claim <id> --agent <name>` · `cards create --json` · `cards publish <id>` (собирает пост, отправляет в `/agent/posts`, ставит `published` и `PostSlug`) · `posts get|update|hide <slug>` · `cards update <id> --json` (проверяет допустимый переход статуса и дописывает `AgentLog`) · `players index` · `players upsert --json` · `results add <slug> --json` · `festivals sync --json` · `media find` · `media upload <url> [--player] [--festival]` · `media add --json` · `recent [--hours]` · `state get|set <key>` · `notion setup` · `notion cleanup` · `notion digest` (переписывает страницу «Сводка»).

Вывод в JSON, ошибки в stderr с ненулевым кодом. Агенты вызывают CLI через Bash.

Генерация картинок: `media generate --prompt` через OpenAI Images (ключ `OPENAI_API_KEY` уже есть в parser). Промпт всегда без людей.

## Файлы

```
.claude/agents/{scout,data-desk,editor,writer,photo-editor,tg-moderator,translator,publisher}.md
.claude/commands/newsroom.md
newsroom/sources/<site>.md          # URL ленты, как найти новые статьи, особенности, язык
newsroom/guides/{tone,coverage,categories,spam-rules,glossary,escalation}.md
parser/src/newsroom/*.ts            # CLI
```

## Ошибки и надёжность

- Любой сбой агента оставляет карточку в её текущем статусе; следующий запуск подхватит её снова.
- Переходы статусов проверяет CLI (например, из `found` нельзя сразу в `ready`).
- Сайт недоступен или заблокирован расширением: скаут пропускает его и пишет в сводку. Если сайт падает 3 запуска подряд, это видно в сводке как предупреждение.
- Защита от двойной обработки: `cards claim <id> --agent <name>` ставит `LockedBy` и `LockedAt`. `cards list` не отдаёт карточки с блокировкой моложе часа; `cards update` снимает блокировку.
- Перед публикацией publisher обязательно сверяется с `recent`: дубль даёт `rejected`, а не публикацию.
- `/agent/*` без правильного `x-agent-secret` отвечает 401. Секрет не попадает в промпты агентов, `AgentLog` и вывод CLI.

## Проверка

- CLI и API: unit-тесты на валидацию полей, переходы статусов, разбиение и склейку длинного текста, upsert результатов по `externalId` без удаления, `/agent/posts` для WEB и TG (создание, повторная публикация как обновление), `published: false`, 401 без секрета и с чужим `SYNC_SECRET`.
- Агенты: прогон на 2–3 сайтах с `MAX_POSTS_PER_RUN=3` и ручной проверкой карточек в Notion до включения полной автономии. Правила шлифуем по `AgentLog`.

## Проверено (спайк, 2026-12-01)

- Три субагента параллельно открыли gipsyteam.ru/news, cardplayer.com/poker-news и tritonpokerseries.com/news/headlines в своих вкладках Chrome, вызвали CLI (`npm run -s newsroom -- players index`) и закрыли вкладки. Время — около 20–25 с на агента, ошибок и запросов разрешений не было.
- Инструменты claude-in-chrome у субагентов отложенные: каждый агент один раз загружает их через ToolSearch (поэтому ToolSearch в списке tools у всех агентов с браузером). Агенты сами подгружают скилл chrome-browser — это нормально.
- Первый вызов `tabs_context_mcp` с createIfEmpty создаёт пустую служебную вкладку; оркестратор закрывает её в конце запуска.
- Новые файлы `.claude/agents/*.md` и `.claude/commands/*.md` Claude Code подхватывает сам, но не мгновенно: сразу после создания `subagent_type` не находится, через несколько минут агенты и `/newsroom` становятся доступны без перезапуска сессии.

## Порядок реализации

1. **Данные:** миграция Prisma, `/agent/*` с `AGENT_SECRET`, `newsroom notion setup` и `cleanup`, CLI, удаление `posts/sync`, `syncNotionToDB` и старых скрейперов.
2. **Агенты:** `guides/*`, `sources/*`, `.claude/agents/*`, `/newsroom`; сначала translator и tg-moderator (работают на уже идущем TG-потоке), потом scout + editor + writer + photo-editor + publisher, последним data-desk.

3. **Команды:** каналы и игроки, серии, источники, посты (см. «Управляющие команды»).

Каждая часть получает свой план реализации.

## Вне рамок

Админка, аналитика, серверный запуск агентов (пока только локально), стримы.
