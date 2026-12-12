---
description: Update a media source (TG media channel or X account) — name, avatar, description, mode VERBATIM/REWRITE; remove one for good.
argument-hint: "update <media> <what> | remove <media>"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<медиа>` — slug, имя или канал из `NR media-sources list` (несколько → спроси).

## update <медиа> <что>
- имя, описание, режим (`VERBATIM` — тексты как есть, `REWRITE` — переписываем) → `NRA media-sources update <slug> --json '{"name":"…","description":"…","mode":"…"}'` (только изменённые поля).
- аватар `<url>` → `NR media upload <url> --credit "<домен>" --source-url <страница> --tag avatar`, затем `NRA media-sources update <slug> --json '{"avatarUrl":"<url из ответа>"}'` (API принимает только адреса нашего CDN). Без URL — по operator.md «Сайты и Telegram»: локально `NRA tg info <tgChannel> --avatar` → `avatarUrl` (уже на нашем CDN, upload не нужен); на проде — аватар со страницы `t.me`, не `tg info`.
- включить/выключить источник → `{"active":true|false}` (отвязать канал совсем — `/channel remove`).
- канал (`tgChannel`) здесь не меняется — это `/channel move`.

Покажи «было → стало» (`NR media-sources list` до и после; описание в списке не показывается — для него покажи только новый текст).

## remove <медиа>
Удалить источник насовсем (X-аккаунт, который больше не читаем, или добавленный по ошибке). Покажи его из `NR media-sources list`, спроси подтверждение. Затем: `NRA media-sources update <slug> --json '{"active":false}'` (X-ридер перестаёт его читать) → его опубликованные посты — каждый `NRA posts hide <slug поста>` → `NRA media-sources remove <slug>`: удаляет источник, его скрытые посты (с лайками и комментариями) и подписки на него. С TG-каналом — сначала `/channel remove`. Отказ «published posts» — какой-то пост ещё не скрыт.
