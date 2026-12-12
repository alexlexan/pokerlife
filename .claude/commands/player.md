---
description: Manage a player — add, update anything (tg, x, hendonmob, twitch, youtube, names, alias, photo, bio), refresh stats/results, merge duplicates, set photo.
argument-hint: "add <name|HM url> | update <player> <what> | refresh <player> | alias <player> <nick> | merge <keep> <remove> | photo <player> [url]"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<игрок>` — slug, имя или ник: найди в `NR players index` (несколько совпадений → спроси).

## add <имя | ссылка HM>
Сначала проверь `NR players index` (уже есть → скажи и предложи `update`/`refresh`). Нет — `data-desk` с заданием «имя: data-desk-cmd; сделай только: раздел E — игрок <имя/ссылка HM>. Верни slug» (кандидаты в отчёте → спроси владельца и перезапусти с выбранной ссылкой). Отчёт.

## update <игрок> <что угодно>
Разбери, что именно меняется, и сделай:
| Что | Действие |
|---|---|
| `tg @канал` | привязка канала к этому игроку — шаги `/channel add` (`.claude/commands/channel.md`): 0 (канал не привязан к другому владельцу), 1 (данные канала: локально `tg info`, на проде `t.me/s` — operator.md), из шага 3 — позиция чтения, `channels add` с этим `playerSlug`, ники канала в `aliases`, Twitch/YouTube из описания; затем 5 (проверка позиции). Тип канала и поиск игрока не нужны — игрок уже есть. Прежний канал игрока отвяжется сам (его позицию чтения не трогай). |
| `hm <ссылка>` (любой случай) | Сначала найди n из ссылки в `hendonmobId` по `NR players index`. Есть у другого игрока → это дубль: покажи обоих, предложи `/player merge`, ничего не меняй. |
| `hm <ссылка>` (не было) | `NR players update <slug> --json '{"hendonmobId":"<n из ссылки player.php?a=r&n=…>","hendonmobUrl":"<ссылка>"}'`, затем `data-desk`: «имя: data-desk-cmd; сделай только: игрок <slug> — загрузи статистику и ранги с Hendon Mob (`players update`) и полную историю результатов за все годы, live и online (`players results-add` с externalId; ручные результаты сопоставятся сами, без дублей)». |
| `hm <ссылка>` (была другая) | Покажи текущую ссылку (`https://pokerdb.thehendonmob.com/player.php?a=r&n=<hendonmobId>`, `hendonmobId` — в `NR players index`) и результаты (`NR players get <slug>`: `resultsTotal` + `onlineResultsTotal` — всего; в `results` за 2 года — сколько с `source: HENDONMOB`), предупреди, что удалятся **все** результаты с Hendon Mob (ручные `MANUAL` останутся), спроси подтверждение → `NRA players results-clear <slug> --source HENDONMOB`, `players update` с новыми `hendonmobId`/`hendonmobUrl`, `data-desk` как выше (на проде: очистку и update — сам из чата, в `run-agent.sh` — только data-desk; operator.md). После отчёта проверь `NR players get <slug>` → `resultsTotal`: 0 при непустом профиле HM — data-desk не дошёл, запусти его ещё раз. |
| `twitch <ник>`, `youtube <ссылка>` | `NR players update <slug> --json '{"twitchChannel":"<логин Twitch, без URL>"}'` / `{"youtubeChannel":"<полный URL канала>"}`. |
| `x <хендл или ссылка>` | `NR players update <slug> --json '{"xHandle":"<хендл или ссылка x.com/…>"}'` — API сам приводит к нижнему регистру без `@`; `null` — убрать. |
| `ru "…"`, `en "…"`, страна, город | `players update` с `nameRu` / `nameEn` / `country` (+ `flagEmoji`, `region`: CIS или OTHER) / `city`. |
| `alias "…"` | как `/player alias`. |
| `bio` | поля: `bioRu` — русский, `bio` — английский. Если владелец дал текст — запиши (второй язык переведи сам и покажи). Если «напиши сам» — составь 2–3 предложения по данным профиля и результатам (`NR players get <slug>`), покажи владельцу оба языка, запиши после «да». |
| `photo <url>` | как `/player photo`. |

## refresh <игрок>
`data-desk`: «имя: data-desk-cmd; сделай только: игрок <slug> — обнови статистику и ранги (шаг 5), новые результаты live и online (шаг 6), фото, если нет (шаг 10, фото)». Без `hendonmobId` — скажи владельцу и предложи `update <игрок> hm <ссылка>`. Отчёт: что изменилось.

## alias <игрок> <ник>
Текущие `aliases` из `NR players index` (в публичном `NR players get` их нет) + новый ник (без дубля, без учёта регистра) → `NR players update <slug> --json '{"aliases":[<все старые>, "<новый>"]}'` — список заменяется целиком, старые не теряй.

## merge <оставить> <удалить>
Покажи обоих (`NR players get <slug>`): `resultsTotal`, `postsCount`, `tgChannel`, `hendonmobId`. Если `tgChannel`/`hendonmobId` есть у обоих — предупреди: останутся значения оставляемого игрока, а канал удаляемого перестанет читаться (при необходимости потом `/channel add`). Спроси подтверждение. `NRA players merge --keep <slug> --remove <slug>`. Ответ — только `{slug, merged}`: что перенесено, покажи по `NR players get <оставить>` после слияния (результаты, посты, канал; aliases — в `NR players index`).

## photo <игрок> [url]
С URL: `NR media upload <url> --player <slug> --credit "<домен>" --source-url <страница, откуда картинка> --tag portrait` → `NR players update <slug> --json '{"photoUrl":"<url из ответа>"}'`. Без URL: найди по `.claude/skills/image-search/SKILL.md` (Google Images в Chrome, проверка глазами), затем так же.
