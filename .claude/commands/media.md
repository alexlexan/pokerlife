---
description: Update a media source (TG media channel) — name, avatar, description, mode VERBATIM/REWRITE.
argument-hint: "update <media> <what>"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<медиа>` — slug, имя или канал из `NR media-sources list` (несколько → спроси).

## update <медиа> <что>
- имя, описание, режим (`VERBATIM` — тексты как есть, `REWRITE` — переписываем) → `NRA media-sources update <slug> --json '{"name":"…","description":"…","mode":"…"}'` (только изменённые поля).
- аватар `<url>` → `NR media upload <url> --credit "<домен>" --source-url <страница> --tag avatar`, затем `NRA media-sources update <slug> --json '{"avatarUrl":"<url из ответа>"}'` (API принимает только адреса нашего CDN). Без URL — по operator.md «Сайты и Telegram»: локально `NRA tg info <tgChannel> --avatar` → `avatarUrl` (уже на нашем CDN, upload не нужен); на проде — аватар со страницы `t.me`, не `tg info`.
- включить/выключить источник → `{"active":true|false}` (отвязать канал совсем — `/channel remove`).
- канал (`tgChannel`) здесь не меняется — это `/channel move`.

Покажи «было → стало» (`NR media-sources list` до и после; описание в списке не показывается — для него покажи только новый текст).
