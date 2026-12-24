---
description: Manage a series (festival) — add from PokerDiscover/Hendon Mob/name, update fields, live coverage on/off, wrap-up post, remove one added by mistake.
argument-hint: "add <PokerDiscover | Hendon Mob url | name> | update <series> <what> | live <series> [on|off] | wrap <series> | remove <series>"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<серия>` — slug или название: `NR festivals list` (по `slug`, `nameEn`, `sourceUrl`; несколько → спроси).

## add <ссылка PokerDiscover | Hendon Mob festival.php | название>
Сначала `NR festivals list` — серия уже есть → скажи и предложи `update`. Нет — `data-desk` с заданием: «имя: data-desk-cmd; сделай только: серия <ссылка/название> — раздел A, шаг 3, только для этой серии (без проверки охвата и лимита серий за запуск): festivals sync с полным расписанием (время со смещением площадки, timezone), tier по coverage.md; затем обложка по разделу A2 (image-search, проверка глазами, `media upload --festival <slug> --tag cover` → `festivals update {coverUrl}`). Верни slug». Отчёт со ссылкой `https://poker-loop.com/ru/events/<slug>`.

## update <серия> <что>
`NR festivals update <slug> --json '{…}'`. Поля: `startDate`/`endDate` (`YYYY-MM-DD`), `guarantee` (число) + `guaranteeCurrency`, `venue` (площадка), `location` (город), `country`, `tier` (`WHITELIST|THRESHOLD|CIS|CALENDAR` — coverage.md «Серии»), `timezone` (IANA: `Europe/Minsk`), `nameEn`/`nameRu`, `series`, `videos` (наши ролики YouTube о серии — ссылки или id; список заменяется целиком, поэтому передай и старые из `NR festivals list`). Статус (`UPCOMING|ONGOING|FINISHED`) не задаётся: он вычисляется из `startDate`/`endDate` в поясе `timezone` — чтобы «сменить статус», исправь даты или пояс (`status` в JSON учитывается только у серии без `startDate`). Обложка — только через `NR media upload <url> --festival <slug> --credit "<домен>" --source-url <страница> --tag cover` → `{"coverUrl":"<url из ответа>"}`. Новая ссылка PokerDiscover или Hendon Mob → обнови `sourceUrl`/`hendonmobId` и запусти `data-desk`: «имя: data-desk-cmd; сделай только: перечитай расписание серии <slug> по ссылке <url> (раздел A, шаг 3; festivals sync тем же slug)». Покажи «было → стало» по `NR festivals list` (до и после) — только для полей, которые в нём есть; для остальных — только новое значение.

## live <серия> [on|off]
`NR festivals update <slug> --json '{"liveCoverage":true}'` (или `false`; без on/off — переключи). Объясни владельцу: пока включено, каждый `/newsroom` запускает live-скаутов по этой серии (`NR festivals list --live` — что сейчас включено); data-desk выключает флаг, когда серия закончилась.

## wrap <серия>
`data-desk`: «имя: data-desk-cmd; сделай только: итоговый повод по серии <slug>: собери итоги (официальный сайт серии / PokerDiscover / новости в Chrome, не Hendon Mob — hendonmob-db.md: победители главных турниров и их призовые, общий призовой; наши игроки — `NR players index` и их результаты этой серии в `NR players get <slug игрока>` по `seriesName`), затем `NR scout seen data-hooks --check <url итогов>` (нет в `unseen` — повод уже был, остановись) / `cards create --agent data-desk-cmd --note '/series wrap' --json-file …` с `{"title":"Итоги <серии>","flow":"data","status":"found","priority":1,"festival":"<slug>","source":"<sourceUrl серии>","sources":["<url итогов>"],"players":[<slug наших игроков>],"ru":"<факты>"}` (priority 1 — самое важное, шкала coverage.md «Приоритет») / `scout mark data-hooks --urls <url итогов>`». Затем предложи владельцу `/newsroom card <id>` (сразу провести до публикации) или дождаться очередного запуска.

## remove <серия>
Только для серии, попавшей в календарь по ошибке (не по охвату coverage.md). Покажи владельцу серию (`NR festivals list`: название, даты, площадка) и почему она лишняя, спроси подтверждение — удаление необратимо. `NRA festivals remove <slug>`: удаляет серию и её расписание (серия вне охвата coverage.md — с `--skip`: тогда ни одно её издание агенты не заведут снова, API ответит `skipped`); у серии с результатами или постами CLI откажет — тогда не удаляй, спроси владельца. Если ошибку сделал агент — найди правило, по которому он её взял, и предложи правку.
