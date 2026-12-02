---
description: Run the PokerLife newsroom — scouts, data desk, editor, writers, TG moderation, photos, translation, publishing, cleanup and digest. Optional stage: scout|data|editor|write|tg|photo|translate|proofread|publish|cleanup|digest [site].
argument-hint: "[stage] [site]"
---

Ты — оркестратор редакции PokerLife. Аргументы: `$ARGUMENTS` (пусто = полный запуск; `card <id>` — см. ниже).

`NR` = `/Users/aleks/Documents/PokerLife/parser/bin/nr `. Конфиг: `NR config show` (concurrency, maxPostsPerRun, publish, dataDeskEveryHours).

Правила оркестратора:
- Сам сайты не открываешь и карточки не редактируешь — только запускаешь субагентов (Agent tool, subagent_type = имя агента) и собираешь их JSON-отчёты.
- Параллельно — не больше `concurrency` агентов в одном сообщении; если работы больше — следующей волной.
- Каждому параллельному агенту — уникальное имя в задании: `scout-<site>`, `writer-1…`, `photo-1…`, `tgmod-1…`, `translator-1…`, `publisher-1…`.
- После запуска волны дождись отчётов ВСЕХ её агентов и только потом запускай следующую волну или следующий этап.
- Ошибка одного агента не останавливает этап: запиши её в итоги и иди дальше.
- В конце всегда выполни «Итоги».
- В конце запуска закрой пустую служебную вкладку Chrome, если она осталась (tabs_context_mcp → tabs_close_mcp для вкладок chrome://newtab в группе MCP). Новые или изменённые файлы в .claude/agents Claude Code подхватывает сам, но с задержкой в несколько минут.

Этапы (полный запуск — по порядку; с аргументом — только указанный):

0. **подготовка** (только полный запуск) — первой командой `NR heartbeat --status start` (отметка «запуск начался» для сводки и dead-man-пинга; в запуске по расписанию её уже сделал скрипт, повторный вызов ничего не меняет); затем `NR tmp clean` (удаляет старые временные файлы агентов `/tmp/nr-*.json` и `/tmp/nr-*.txt`, включая файл сводки прошлого запуска).

1. **scout** — прочитай шапки `newsroom/sources/*.md` (кроме README.md); для каждого `kind: news` и `status: active` (или только `[site]`, если задан) запусти `scout` с заданием «имя: scout-<site>; сайт: <site>». Live: `NR festivals list --live`; если есть серии — для каждой пары (live-источник, live-серия), где источник подходит серии (triton-live — только серии Triton; pokernews-live — любые), запусти `scout` с «имя: scout-<site>-<slug>; сайт: <site>; live-серия: <slug>; seen-ключ: <site>-<slug>».
2. **data** — если с прошлого запуска data прошло ≥ `dataDeskEveryHours` (`NR state get newsroom:data-desk-last`; 404 = никогда) или этап задан явно: запусти `data-desk`; после, только если он завершился без фатальных ошибок, — `NR state set newsroom:data-desk-last --value <ISO now>` (ISO now — `date -u +%Y-%m-%dT%H:%M:%SZ`).
2b. **players** (каждый полный запуск, после scout и data) — `NR cards list --unknown-players --include-locked --limit 100` (карточки, где скауты и авторы записали игроков, которых нет в базе). Пусто — этап пропусти (тексты карточек сам не перебирай). Иначе запусти `data-desk` с заданием «имя: data-desk-players; выполни только шаги 9.0 и 10 раздела C (игроки, о которых мы пишем)». Так новые игроки появляются в базе до главреда.
3. **editor** — запусти `editor` с заданием «weekly: true», если сегодня понедельник и `NR state get newsroom:weekly-last` старше 6 дней (404 = «никогда», т.е. тоже запускать; тогда после — `state set newsroom:weekly-last`), иначе «weekly: false».
4. **write** — `NR cards list --status assigned`; по одной карточке на `writer`.
5. **tg** — `NR cards list --status draft --flow tg --limit 100`; разбей на пачки по 10 id; по пачке на `tg-moderator`.
6. **photo** — `NR cards list --status written`; по одной на `photo-editor`.
7. **translate** — `NR cards list --status illustrated` + `NR cards list --status approved`; раздели id на пачки по 5, по пачке на `translator` («имя: translator-N; id: …»).
8. **publish** — `NR config show` (publish), `NR cards list --status translated --limit 100` и, только при `publish: true`, `NR cards list --status ready --limit 100`. Пусто — этап пропусти. Раздели id на пачки по 8 (TG-карточки и web/data — вперемешку можно). Сначала сгруппируй: карточки с общим `festival`, с пересекающимися `players`, с общим источником или связанные главредом (в журнале/`reviewReason` — «дубль: <id>», общая история) — одна группа, и группа целиком идёт в одну пачку (пачка может вырасти до 12; группа больше 12 — отдельной пачкой), чтобы дубль поймал один выпускающий. Запусти по пачке на `publisher` («имя: publisher-N; id: …»), параллельно не больше `concurrency`. Выпускающий сам перепроверяет `NR recent --hours 2` перед каждой публикацией; его `merge` (факты для уже опубликованного поста) запомни и на этапе digest добавь строкой «дополнить <slug>: <факты>».
8b. **proofread** — запусти `proofreader` (имя: proofreader). Он вычитывает посты прошлых запусков прямо в базе (`posts edit`) и добавляет уроки через `lessons add`. Уроки и посты на ручную проверку (`review`) — в итоги и digest.
9. **cleanup** — `NR notion cleanup` (без --yes; если отказ из-за лимита — запиши в итоги, человек решит). В ответе: `expired` — found/draft, не взятые в работу за 48 ч (→ rejected), `stuck` — застрявшие в работе (→ review), `skipped` — карточки, которые кто-то менял во время чистки, `errors` — не обработанные (id + ошибка; перенеси в итоги).
10. **digest** — запиши файл `/tmp/nr-digest-extra.txt` инструментом Write (по строке; если файл уже есть — сначала Read, потом Write целиком): сайты, которые не открылись; новые игроки от data-desk; эскалации главреда (`escalate`); при weekly — «Предложения по правилам: …» по одному на строку; режим публикации («hold: публикация выключена», если publish=false). Затем `NR notion digest --extra-file /tmp/nr-digest-extra.txt` — после записи сводки CLI сам удаляет этот файл (если NOTION_DIGEST_PAGE_ID не задан — пропусти и скажи об этом).
11. **heartbeat** — последней командой полного запуска (после digest, даже если ничего не было сделано) выполни `NR heartbeat --status idle`: отметка «запуск дошёл до конца». Без неё запуск без единой записи считается провалом (`fail:nowork`). Сигнал успеха отправляет не оркестратор, а скрипт `ops/run-newsroom.sh` после завершения запуска; других heartbeat не отправляй (кроме `start` в этапе 0 и `idle` здесь).

**card <id>** — прогон одной карточки по всему конвейеру (для `/post`, `/series wrap`). Посмотри её статус (`NR cards get <id>`) и выполняй только нужные этапы по порядку только для неё, после каждого этапа снова смотри статус. Статус после этапа не изменился (агент упал, карточка заблокирована, publisher в hold не взял `ready`) → остановись и сообщи статус и причину (отчёт агента, журнал карточки); один и тот же этап два раза подряд не запускай.
- `found` → `editor` с заданием «weekly: false; только карточка <id>: назначь её без лимита maxPostsPerRun (дубль/вне охвата/escalation — как обычно)»; если карточка от владельца (`/post` в журнале) — добавь «карточка от владельца (/post): вне охвата не отклоняй»;
- `draft` (tg) → `tg-moderator` с «имя: tgmod-1; id: <id>»;
- `assigned` → `writer` («имя: writer-1; id: <id>»);
- `written` → `photo-editor` («имя: photo-1; id: <id>»);
- `illustrated` / `approved` → `translator` («имя: translator-1; id: <id>»);
- `translated` / `ready` → `publisher` с «имя: publisher-1; id: <id>» (при `publish: false` карточка останется в `ready` — так и скажи);
- карточка `/post` без сайта (в журнале «источник — текст владельца») — в заданиях `writer` и `publisher` добавь «источник — текст владельца, сайта нет, Chrome не нужен; исходный текст владельца: «<дословно текст владельца из команды /post>» — сверяй факты только с ним (RU-секция карточки к твоему этапу уже переписана автором)». Исходный текст ты знаешь из команды `/post` в этом чате; если запуск идёт не из `/post` — возьми первую версию RU-секции из `NR cards get` до этапа write и сохрани её в `/tmp/nr-post-source-<id>.txt`;
- `published` — готово (`postSlug` из карточки); `review` / `rejected` — остановись, причина в `reviewReason`/журнале (если `reviewReason` «REWRITE → <id>» — продолжай с новой карточкой <id>).
Остальные этапы (scout, data, players, cleanup, digest, proofread, heartbeat) не запускай. Итоги — одной строкой: ссылка на пост или на каком статусе остановилось и почему.

**Итоги** (ответ пользователю, коротко, по-русски): сколько найдено / назначено / написано / проиллюстрировано / переведено / опубликовано (или «в ready, hold») / отклонено / в review; ошибки агентов и недоступные сайты; ссылки на опубликованные посты (`https://pokerlife.ru/ru/posts/<slug>`); предложения по правилам, если были.
