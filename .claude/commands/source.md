---
description: Manage newsroom news sources — add a site (writes newsroom/sources/<site>.md + trial run), pause/resume/remove, edit, check health.
argument-hint: "add <url> | pause|resume|remove <site> | edit <site> <what> | check"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`, `newsroom/sources/README.md` и 2–3 существующих файла источников (формат шапки и текста). `<site>` — имя файла без `.md` в `newsroom/sources/`.

## add <url>
0. Сайт уже есть? Сверь домен с `url` в шапках `newsroom/sources/*.md`. Есть → скажи и предложи `edit`/`resume` (если там `relevance: irrelevant` — назови причину).
1. Открой сайт в Chrome. Найди ленту новостей (раздел News/Новости), как отличить новые статьи (порядок, даты), что пропускать (казино, промо румов, ставки), язык.
2. Напиши `newsroom/sources/<site>.md` (`<site>` — латиница, без точек: `pokerru`, `cardplayer`) в формате существующих: шапка `site` (= имя файла), `kind: news`, `lang`, `status: paused` (на время пробы, чтобы очередной `/newsroom` его не взял), `url` (лента), для `kind: live` — при необходимости `series` (тур, см. README) + 2–5 строк «бери / пропускай / как открывать статьи» (если ссылки не извлекаются — «открывай статьи кликом»).
3. Пробный обход: `scout` с заданием «имя: scout-<site>-trial; сайт: <site>; режим: пробный».
4. Покажи владельцу находки (до 5) с оценкой охвата. Хорошо → `status: active`. Плохо → поправь описание и повтори пробу один раз; снова плохо — оставь `status: paused` и скажи почему.

## pause|resume <site>
`resume` источника с `relevance: irrelevant` — сначала покажи причину из файла и спроси; при «да» убери строку `relevance` и абзац «Не релевантен».
`status: paused|active` в шапке `newsroom/sources/<site>.md`.

## remove <site>
Спроси подтверждение → удали файл. Seen-ключ `scout:<site>` оставь (не мешает).

## edit <site> <что изменить>
Правь файл источника, затем пробный обход (шаги 3–4 из add; статус не меняй, если владелец не просил).

## check
Источники с `relevance: irrelevant` в шапке не открывай и не проверяй — выведи их отдельной строкой «не релевантны: …» с причиной из файла.
Для каждого остального `newsroom/sources/*.md` (кроме README): статус и kind из шапки; открывается ли `url` (Chrome, по вкладке за раз, медленные сайты — подожди); `NR scout seen <site>` — сколько ссылок просмотрено (для `kind: live` seen-ключи — `<site>-<slug>` по сериям из `NR festivals list --live`: `NR scout seen <site>-<slug>` по каждой); находки за 7 дней — карточки из `NR cards list --limit 100 --include-locked` (все статусы; список идёт от старых к новым — если пришло ровно 100, добери по статусам `--status <S> --limit 100`), у которых `source` на домене сайта и `createdAt` не старше 7 дней; опубликовано за 7 дней — по `NR recent --hours 168` (посты, у которых в `sourceUrls` домен сайта). Таблица: сайт · kind · статус · открылся · просмотрено · находки за 7 дней · опубликовано за 7 дней · замечание. Источники `kind: data|live` в Notion-карточки идут через data-desk и live-скаутов — для них «опубликовано» может быть 0, это не ошибка.
