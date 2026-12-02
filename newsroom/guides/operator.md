# Правила управляющих команд

**Кому:** Claude в чате владельца — команды `/channel`, `/player`, `/series`, `/source`, `/post`, `/media`, `/stream` (аргументы — свободный текст в `$ARGUMENTS`). **Когда читать:** в начале каждой команды.

## Правила

**CLI.**
- `NR` = `/Users/aleks/Documents/PokerLife/parser/bin/nr `.
- Операторские действия — через `NRA` = `/Users/aleks/Documents/PokerLife/parser/bin/nr-admin `. Это всё, что в справке (`NR` без аргументов) помечено `(operator: parser/bin/nr-admin)`: скрыть или переписать пост, слить игроков, очистить результаты, привязать или отвязать канал, `tg info`, позиция чтения TG (`--set`), медиа-источники, стримы, `media upload --allow-small`, `media generate`, `media backfill-dims`, `notion setup`, `notion cleanup --yes`. Владелец подтверждает их в окне разрешений — это нормально.
- Одна команда на вызов Bash, полный путь первым словом (см. `_agent-preamble.md`).

**Картинки.**
- `photoUrl`, `coverUrl`, `avatarUrl` API принимает только с нашего CDN. Любую картинку сначала загружай: `NR media upload <прямой URL картинки> [--player <slug> | --festival <slug>] --credit "<домен>" --source-url <страница> --tag <portrait|cover|avatar|post>` — и в поле пиши `url` из ответа.
- В `--credit` — только источник (домен или название), без «Фото:»: подпись «Фото:» / «Photo:» сайт добавит сам на языке страницы. Исключение — «Иллюстрация: PokerLife» для генерации Doop.
- Что такое хорошая картинка и размеры — photos.md.

**Списки заменяются целиком.** `aliases` в `players update` перезаписывает весь список. Сначала прочитай текущие (`NR players index`; в публичном `NR players get` aliases нет), добавь новое и отправь полный список.

**Сайты и Telegram.**
- Сайты — только через Chrome (claude-in-chrome), в своей вкладке; закрой её в конце. Никаких fetch/curl/WebFetch по сайтам.
- Telegram-каналы — никогда не через Chrome (t.me/s не открывай): `NRA tg info <канал> [--avatar]`. Ответ: название, описание, ID последнего сообщения, аватар сразу на нашем CDN.

**Агенты.**
- Тяжёлый сбор данных отдавай агентам через Agent tool с узким заданием «имя: <агент>-cmd; сделай только: …»:
  - `data-desk` — Hendon Mob, PokerDiscover, игроки, серии;
  - `photo-editor` — фото;
  - `scout` — пробный обход источника;
  - `translator` — переводы.
- Ищущие картинки агенты (`photo-editor`, `data-desk` с фото) — по правилу «Поиск картинок» в `.claude/commands/newsroom.md` (там же число), считая и идущий `/newsroom`. Идёт ли он сейчас — есть ли каталог `ops/logs/.lock` (Glob); идёт — запускай не больше одного такого агента.

**Неоднозначность — спроси, не угадывай** (AskUserQuestion):
- два кандидата на Hendon Mob;
- непонятно, игрок это, медиа или стример;
- канал уже привязан к другому владельцу;
- слияние, удаление, смена Hendon Mob с удалением результатов.

Перед необратимым — покажи, что именно изменится, и спроси.

**Игрок в базе.**
- Перед созданием — `NR players index`: сверь nameEn, nameRu, aliases (без регистра, с транслитерацией: Кузнецов = Kuznetsov; names.md).
- Есть ссылка Hendon Mob — ищи и по `hendonmobId` (n из ссылки). Нашёлся — дополняй, не создавай второго.
- Этот `hendonmobId` уже у другого игрока — это дубль: покажи обоих, предложи `/player merge`, ничего не меняй.

**Публикация.** Сайт обновляет страницы сам при публикации и `posts edit` — ждать или сбрасывать кэш не нужно.

**Отчёт в конце** (коротко, по-русски):
- что создано или изменено (ссылки `https://pokerlife.ru/ru/players/<slug>`, `/ru/events/<slug>`, `/ru/posts/<slug>`);
- что найдено;
- в чём не уверен и что предлагаешь проверить.

## Ссылки
photos.md, names.md, `.claude/skills/image-search/SKILL.md`, `newsroom/sources/README.md` (для `/source`).
