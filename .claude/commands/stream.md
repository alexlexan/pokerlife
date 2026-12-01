---
description: Manage tracked Twitch/YouTube channels on the Streams page — add (tournament/streamer/player), link to a series or player, remove, list.
argument-hint: "add <url> [турнир|стример|игрок <slug>] [серия <slug>] [ru|en] | link <slug> серия|игрок <slug> | remove <slug> | list"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md` и следуй ему. `<slug>` канала — из `NRA streams list` (вида `twitch-<логин>`, `youtube-<имя>`). Принимаются только каналы Twitch (`twitch.tv/<логин>`) и YouTube (`youtube.com/@handle` или `youtube.com/channel/UC…`); Kick и прочее — скажи, что не поддерживается. Расписаний нет: страница показывает только то, что в эфире сейчас.

## add <url> [турнир|стример|игрок <slug>] [серия <slug>] [ru|en]
0. Дубль? `NRA streams list` — ищи канал по `channelId` (логин Twitch в нижнем регистре / `UC…`) и `handle` (YouTube `@handle`, без учёта регистра). Есть и `active: true` → покажи (slug, kind, привязки) и предложи `link`. Есть с `active: false` → повторный `add` снова включит его (поля из команды обновятся).
1. Открой канал в Chrome (claude-in-chrome, своя вкладка, закрой в конце). Twitch: `https://www.twitch.tv/<логин>/videos?filter=archives` — есть ли прошлые трансляции; YouTube: вкладка «Трансляции» (`…/streams`) — есть ли эфиры. Запиши название канала и язык эфиров.
2. Проверь, что это покер и канал действительно стримит. Казино, слоты, ставки, промо румов/казино без покерного контента — не добавляем. Не стримит (только ролики) — скажи владельцу. Сомнение → спроси.
3. Тип: `турнир` → `TOURNAMENT` (официальный канал серии/тура/рума с трансляциями турниров), `стример` → `STREAMER` (стример-не-игрок нашей базы, медиа-канал), `игрок <slug>` → `PLAYER`. Не указан — определи сам по каналу; сомнение → спроси.
4. **Игрок:** игрок должен быть в базе — `NR players index` (сверь nameEn, nameRu, aliases). Нет → скажи и предложи `/player add`, канал не добавляй. Есть → не `streams add`, а поле игрока (оно само создаёт и поддерживает стрим `PLAYER`): `NR players update <slug> --json '{"twitchChannel":"<логин Twitch, без URL>"}'` или `{"youtubeChannel":"<полный URL канала YouTube>"}` (прежний канал игрока на этой платформе перестанет отслеживаться). Затем найди появившийся стрим в `NRA streams list` (по `playerSlug`) и, если нужно, допиши язык/серию: `NRA streams update <slug стрима> --json '{"lang":"ru","festivalSlug":"<серия>"}'`.
5. **Турнир / стример:** `NRA streams add --json '{"url":"<url>","kind":"TOURNAMENT|STREAMER","lang":"ru|en","displayName":"<название канала>"}'` + `"festivalSlug":"<slug>"`, если дана серия. Серию проверь в `NR festivals list` (нет → предложи `/series add`). `lang` — двухбуквенный код языка эфиров (из аргументов или по каналу). Ответ: `{slug, created}` (`created: false` — канал уже был, обновлён и включён).
6. Аватар не загружай — его подтянет проверка эфиров (раз в несколько минут), как и `UC…` id для YouTube-ссылок через `@handle`.
7. Отчёт по operator.md: тип, платформа, название, язык, привязки, ссылка на страницу стрима `https://pokerlife.ru/ru/streams/<slug>`.

## link <slug> серия|игрок <slug>
Канал — в `NRA streams list`. Серия: проверь в `NR festivals list` → `NRA streams update <slug> --json '{"festivalSlug":"<серия>"}'`. Игрок: проверь в `NR players index` → `NRA streams update <slug> --json '{"playerSlug":"<игрок>"}'` (тип не меняется; канал самого игрока лучше вести через `twitchChannel`/`youtubeChannel`, см. `add`, шаг 4). Отвязать: `null` вместо slug (`{"festivalSlug":null}`). `url` поменять нельзя — для другого канала `remove` + `add`.

## remove <slug>
Покажи канал из `NRA streams list` (название, тип, платформа, привязки к игроку/серии), спроси подтверждение, затем `NRA streams remove <slug>` — канал перестаёт отслеживаться и пропадает со страницы, запись остаётся (повторный `add` его вернёт). Стрим игрока (`PLAYER`) снова включится при любом следующем `players update` этого игрока с `twitchChannel` или `youtubeChannel` — чтобы убрать насовсем, очисти поле: `NR players update <игрок> --json '{"twitchChannel":null}'` (или `youtubeChannel`).

## list
`NRA streams list` (или `NR streams list`) → таблица по активным каналам: тип · платформа · название (`channelName`) · в эфире (`isLive`) · зрители (`viewerCount`) · последняя проверка (`lastChecked`, по Москве). Отключённые (`active: false`) — одной строкой в конце: сколько и какие. Непустой `note` (например «handle not found» — YouTube не знает такой `@handle`, повтор раз в сутки) — покажи отдельной строкой под таблицей и предложи исправить ссылку (`remove` + `add` с верной; повторный `add` того же `@handle` проверит его сразу).
