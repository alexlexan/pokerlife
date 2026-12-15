---
description: Posts — publish a story from a URL/text now, edit a published post, replace its image, hide it, translate old posts without EN.
argument-hint: "<url | text> [player] | edit <slug> <what> | photo <slug> [what is wrong] | hide <slug> [reason] | backfill-en"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`.

## <url | текст> [игрок]
1. `NR recent --hours 168` — нет ли уже поста об этом (по ссылке в `sourceUrls` и по смыслу). Есть → покажи ссылку и спроси, нужен ли второй.
2. Игрок указан, но его нет в `NR players index` (сверь nameEn, nameRu, aliases) → скажи владельцу и предложи сначала `/player add <имя>`; без него в `players` не передавай.
3. Запиши `/tmp/nr-post-cmd.json` и `NR cards create --agent operator --note 'команда /post' --json-file /tmp/nr-post-cmd.json` с `{"title":"<рабочий заголовок>","flow":"web","status":"found","priority":1,"source":"<url>","sources":["<url>"],"ru":"<текст владельца или краткое содержание>","players":["<slug игрока, если указан и есть в NR players index>"]}` (`priority` 1 — самое важное, первым в очереди; шкала — coverage.md, «Приоритет»). Без игрока — не передавай `players`. Ответ `existed: true` → карточка с этим источником уже есть: используй её `id`.
   **Без URL (только текст):** `source` и `sources` не передавай (принимаются только http(s)-ссылки), в `ru` — текст владельца как есть, `--note 'команда /post: источник — текст владельца в секции RU, сайта нет'`.
4. Запусти конвейер для неё: выполни инструкции `.claude/commands/newsroom.md` в режиме `card <id>` (на проде — `ops/run-agent.sh --target prod "/newsroom card <id>"`, operator.md «Прод или локально») (карточка от владельца: editor не отклоняет её как вне охвата; без URL writer и publisher сверяют факты с исходным текстом владельца — как его передать, сказано в newsroom.md, «card <id>»).
5. Отчёт: ссылка на пост (`https://poker-loop.com/ru/posts/<slug>`) или на каком этапе остановилось и почему.

## edit <slug> <что поправить>
`NR posts get <slug>`. Внеси правку в оба языка по смыслу правки (`title`/`text` — RU, `titleEn`/`textEn` — EN). TG-пост (`origin: TG`): текст на языке оригинала не переписывай — правь только перевод (кроме явной опечатки, которую назвал владелец). Заголовок TG-поста (newsroom/guides/tg-titles.md) можно поставить или поправить (`title` + `titleEn`) или снять (`{"title":null}` — пост станет «без заголовка», titleEn очистится сам). Можно также `imageCredit`, `mainPlayerSlug`, `playerSlugs` (полный список); другие поля через `posts edit` не меняются. Покажи владельцу «было → стало» для изменённых абзацев, после «да»: `NR posts edit <slug> --agent operator --note '/post edit: <суть>' --json-file /tmp/nr-post-edit.json` (в JSON — только изменённые поля).

## photo <slug> [что не так с картинкой]
Новая обложка опубликованного WEB/DATA-поста. TG-пост: фото канала не меняются никогда (скажи владельцу); TG-пост из канала игрока — картинку не ставим (photos.md, скажи владельцу); TG-пост канала медиа без медиа, с нашей картинкой (`imageCredit` есть, `posterUrl` нет) или только с видео — можно: в задании photo-editor добавь «режим: TG без фото» (видео-пост получает обложку `posterUrl`, видео остаются). `NR posts get <slug>` — проверь `origin`, запомни текущий `mediaUrls[0]` (герой и серия поста — в полях `mainPlayerSlug`, `playerSlugs`, `festivalSlug`; карточка поста — `notionPageId`). Запусти `photo-editor` с заданием «имя: photo-cmd; пост: <slug> — подбери новую обложку по newsroom/guides/photos.md (режим поста: карточки не бери в работу; <что не так, если владелец сказал>), поставь её через `NR posts edit <slug> --agent photo-cmd --note '<почему>' --json '{"mediaUrls":["<url>"],"imageCredit":"<credit>"}'` и обнови `image`/`media` карточки поста (`notionPageId`), как написано в режиме поста photo-editor». Отчёт: было → стало (оба URL), что на новой картинке, подпись, ссылка на пост (`https://poker-loop.com/ru/posts/<slug>`).

## hide <slug> [причина]
Покажи заголовок поста (`NR posts get <slug>`), спроси подтверждение → `NRA posts hide <slug>`. Причину упомяни в отчёте. Вернуть скрытый пост: `NRA posts update <slug> --json '{"published":true}'`.

## backfill-en
`NR posts list --missing-en --limit 100` (опубликованные посты без `textEn`, старые первыми; больше 100 — повтори после прохода). Пачками по 5: `translator` с заданием «имя: translator-bf-N; посты (не карточки): <slug…>; для каждого: `NR posts get <slug>`, переведи RU → EN (title → titleEn, text → textEn) по glossary.md, names.md и lessons.md, запиши `NR posts edit <slug> --agent translator-bf-N --note 'backfill-en' --json-file /tmp/nr-translator-bf-N-<slug>.json` с `{"titleEn":"…","textEn":"…"}` (у TG-поста без title — только textEn). Если `text` уже на английском — запиши `{"text":"<перевод на RU>","textEn":"<исходный text как есть>"}` (как в конвейере для TG с EN-оригиналом; title — так же: `title` ← перевод, `titleEn` ← исходный)». Не больше 3 переводчиков одновременно. Отчёт: сколько переведено, какие не удалось.
