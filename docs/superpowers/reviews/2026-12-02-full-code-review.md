# PokerLife — сводное код-ревью (2026-12-02)

Ветка `newsroom/part1`. Шесть аспектных ревьюеров (security, infra, api-data, web, newsroom, quality) + архитектурная проверка.
Код только читался; тесты/tsc ревьюеры гоняли (api 296, web 142, parser 253 — зелёные, tsc ×3 чистый, eslint web 0 ошибок).

Обозначения: `SEC-n`, `INF-n`, `API-n`, `WEB-n`, `NR-n`, `QA-n` — номера из отчётов ревьюеров; `ARC-n` — новые находки архитектора.

---

## 1. Итог верификации

| Severity | После проверки | Комментарий |
|---|---|---|
| CRITICAL | **2** | SEC-1 (tg_session через agent state), **ARC-1 (новое)** — `settings.local.json` с широкими allow попадает в безлюдный прогон |
| HIGH | **9** | SEC-3, SEC-4, INF-1, INF-2, API-1, NR-1, NR-2, QA-1, QA-2 |
| MEDIUM | **32** | включая понижённый SEC-2 и новый ARC-2 |
| LOW | **35** | включая понижённый SEC-5 |
| Итого уникальных | **78** | из 81 исходных: 5 дублей слито, 2 новых добавлено |

Полностью ложных срабатываний нет. Изменения severity:

- **SEC-2 HIGH → MEDIUM** (слит с NR-12). Узкий токен корректора действительно выбирается флагом `--role editor`, который ставит сам агент, и тот же процесс держит `AGENT_SECRET`. Но это не отдельная дыра: *любой* агент (включая скаутов, читающих чужие сайты) и так держит полный `AGENT_SECRET`. Узкий токен — гигиена, а не граница доверия; реальная граница — Wave 0 (A-1…A-3, B-1).
- **SEC-5 MEDIUM → LOW**. `/AGENT/...` действительно обходит nginx `location /agent/` (Express по умолчанию регистронезависим), но секрет всё равно обязателен, а запрос попадает в `location /` с лимитом `api`. Теряются только IP allow-list (опционален) и отдельный лимит. Фикс дешёвый — оставлен в Wave 1.
- **SEC-3 подтверждён (HIGH), но есть путь проще** — см. ARC-1. Правило `Bash(npm run -s newsroom:*)` — префиксное: команда `npm run -s newsroom --node-options="--require /tmp/nr-x.js" -- state get x` начинается с разрешённого префикса и не содержит операторов/подстановок, которые Claude Code разбивает или помечает. Флаги до `--` — конфиг npm; `node-options` попадает в `NODE_OPTIONS` дочернего node. Файл `/tmp/nr-x.js` агент пишет через разрешённый `Write(//tmp/nr-*)`. Итог — произвольный код с env из `parser/.env`. Эксплойт не запускался.
- **API-1 подтверждён, с уточнением**: `eventSlug` не передаёт **ни один** промпт, skill или команда (grep по репо: только seed, API и web). Значит сегодня `eventId` есть только у seed-данных, и таблицы результатов фестивалей в проде будут пустыми в любом случае — см. ARC-2. Но баг перезаписи реально бьёт каждый прогон data-desk: неотправленные `seriesName`/`country` → `null`, `currency` → `"USD"` (и `prizeUsd` пересчитывается неверно для не-USD результатов). Строки, сопоставленные с ручными, тоже отвязываются.
- **NR-1 подтверждён**: `cards claim` патчит `LockedBy/LockedAt` → Notion обновляет `last_edited_time` → `selectForCleanup` (`admin.ts:97`) никогда не видит карточку как stuck. Счётчик `attempts` (`card.ts:143-154`) считает только возвраты на доработку, не «взял и бросил», поэтому петлю он не ловит.
- **WEB-1 подтверждён**: `curl -H "Accept-Language: en" localhost:3000/players` → `307 /en/players`; с UA Googlebot и en-заголовком `/` → `/en`. `localeDetection` в `web/src/i18n/routing.ts` не выключен.
- **INF-16 подтверждён, но LOW**: `dotenv` в devDependencies, `prune --omit=dev` его удаляет, но он доезжает транзитивно (`prisma → @prisma/config → c12 → dotenv`, hoisted). Работает случайно — перенести в dependencies.
- **WEB-12** (`middleware.ts` → `proxy.ts`): в памяти проекта зафиксировано, что `middleware.ts` выбран намеренно. Оставлено LOW «перепроверить на Next 16.x перед переименованием», не делать вслепую.

### Новые находки архитектора

- **ARC-1 CRITICAL — безлюдный прогон наследует `.claude/settings.local.json`.** `ops/run-newsroom.sh:6,61` делает `cd /Users/aleks/Documents/PokerLife` и запускает `claude -p "/newsroom" --chrome --permission-mode dontAsk` без `--setting-sources`. Значит грузится и локальный файл владельца с `Bash(cat:*)`, `Bash(git:*)`, `Bash(docker exec:*)`, `Bash(docker compose:*)`, `Bash(npx prisma:*)`. Любой субагент может `cat parser/.env` (Notion-токен, `AGENT_SECRET`, `SYNC_SECRET`, S3-ключи, TG API hash), `docker exec` в postgres, `git -c core.pager=…` / `git push`. Вместе с Chrome `navigate` это готовый канал эксфильтрации. SEC-3 на этом фоне — второй по простоте путь.
- **ARC-2 MEDIUM — у результатов фестивалей нет источника данных.** `POST /agent/players/:slug/results` принимает `eventSlug`, web рендерит `festival-results`, но ни data-desk, ни `/player`, ни `/series` его не шлют. Фича показывает только seed-данные. Это решение владельца (см. §6), а не просто баг.
- **ARC-3 (наблюдение, LOW)** — deny-правила в `.claude/settings.json` (`posts hide`, `players merge`…) косметические: префикс обходится перестановкой флагов (`npm run -s newsroom -- --agent x posts hide`). Реальная защита — `assertAgentCommand` в CLI (`guard.ts`), и она работает. Не полагаться на deny как на защиту.
- **ARC-4 (паттерн)** — три фикса прошлого раунда «закрыты», но пусты: Plan B Task 5 (аудит агентов: API логирует `X-Agent-*`, CLI их не шлёт — QA-1), Plan D5 (токен корректора выбирается флагом — SEC-2), Plan A Task 6 (stuck → review, сломано claim'ом — NR-1). Каждый покрыт юнит-тестом только с одной стороны шва.

### Незакоммиченное в рабочем дереве

`newsroom/config.json`: `publish: true`; `.claude/settings.json`: deny `posts:*` заменён на `posts hide`/`posts update` (открыт `posts edit` для корректора — ок, CLI-guard всё равно блокирует hide/update), добавлен `Bash(date:*)` (безвреден; отступ табом). При CRITICAL-находках `publish: true` означает, что агент после prompt injection публикует и правит живые посты без человека. `ops/README.md` сам говорит держать `publish:false` до проверенного первого прогона.

---

## 2. Дедупликация

| Объединено | Итоговый пункт |
|---|---|
| SEC-2 + NR-12 | токен корректора выбирается флагом (MEDIUM) |
| SEC-10 + QA-11 | одна таблица `Config` для секретов парсера, state агентов и `/config` (LOW, корень — в B-1) |
| API-3 + WEB-3 | статус фестиваля/события только ручной → «Upcoming» + 00:00:00 в день старта (MEDIUM) |
| API-7 + SEC-9 | валидация body в subscriptions/posts (типы id, cursor-массив, banned like) (LOW) |
| WEB-11 + QA-6 | slug без `encodeURIComponent` + разнобой обработки ошибок детальных страниц (MEDIUM) |
| SEC-3 + ARC-1 | выход агента за пределы CLI (решается вместе в A-1/A-2) |
| SEC note + NR note | незакоммиченные `publish:true` / deny-правила |

---

## 3. Архитектурный взгляд: системные причины

### R1. Граница доверия агентов проведена промптом, а не процессом
Сейчас: один процесс `claude` со всеми субагентами, один env с полным `AGENT_SECRET` + Notion + S3, права Bash по строковому префиксу (плюс протёкший `settings.local.json`), Chrome владельца с его логинами, state агентов в той же таблице, что сессия Telegram. Радиус поражения одного prompt-injected скаута = весь контент сайта + TG-аккаунт + Google/прочие сессии владельца в Chrome.
Находки кластера: ARC-1, SEC-1, SEC-2, SEC-3, SEC-4, SEC-6, SEC-10, QA-1, NR-12, ARC-3.

Прагматичный минимум (без «enterprise»):
1. **Изолировать настройки прогона**: `--setting-sources project` в `run-newsroom.sh` + явные deny на чтение секретов (`Read(**/.env*)`, `Read(**/session.txt)`). Убивает ARC-1.
2. **Вход в CLI — не через npm**: `parser/bin/nr` (sh/node-обёртка, `exec node … cli "$@"`), allow-правило `Bash(/Users/aleks/Documents/PokerLife/parser/bin/nr:*)`; все аргументы уходят в argv скрипта, не в npm/node. Убивает SEC-3. Промпты меняются в одном месте (генерируемый preamble, Plan A Task 12).
3. **State агентов — своё пространство ключей**, сервер разрешает только префиксы, которые агенты реально используют; секреты парсера (`tg_session`) недостижимы. Убивает SEC-1, половину SEC-10/QA-11.
4. **Отдельный профиль Chrome без логинов** для прогонов (агенты ходят в Notion через CLI, Chrome им нужен только для чтения публичных сайтов и поиска картинок). Убивает SEC-4.
5. **Аудит**: CLI шлёт `X-Agent-Name/Note` на всех записях — после инцидента есть кто/что/зачем. QA-1.
Разделение токенов по стадиям внутри одного `claude`-процесса невозможно честно — это потребовало бы отдельного процесса на стадию. Предлагается только для корректора и только позже (W2-6).

### R2. Производное состояние хранится как ручные поля
Статус фестиваля/события пишется руками (API-3/WEB-3) и «протухает» в день старта; «застрявшая карточка» вычисляется из `last_edited_time`, которое меняется побочно (NR-1); `currency/prizeUsd/eventId` пересчитываются при каждом upsert с дефолтами (API-1, API-2); «Игрок месяца» — UTC-месяц и любой малый кэш (API-6).
Структурное правило: **статус = функция от дат** (одна `festivalPhase()` в API, ручное поле только для override CANCELLED/POSTPONED), **время смены статуса — явное поле** (`StatusChangedAt`), а не системный timestamp.

### R3. Записи агентов имеют семантику «заменить», где нужен «патч»
`parseResults` превращает «не прислано» в `null`/`"USD"` (API-1); `publish` при повторе перезаписывает правки корректора (NR-5); привязка аккаунта сначала чистит, потом ищет (API-5). Правило для всех `/agent/*` записей: **undefined = не трогать; дефолты только при create; повтор идемпотентен**. Добавить это в `api/AGENTS.md`/конвенции, чтобы следующие роуты не повторяли ошибку.

### R4. Нет обратной связи: «зелёное» не значит «работает»
Heartbeat `ok` = exit code 0 (NR-2), аудит-заголовки не шлются (QA-1), нет CI (QA-2), нет uptime-мониторинга (INF-14), контракт-тесты на фикстурах. Отсюда ARC-4 — фиксы, которые «прошли тесты», но не работают на шве. Минимум: GitHub Actions (tests + tsc ×3 + eslint web), heartbeat по факту прогресса, внешний uptime-пинг. Для швов CLI↔API — тест, который ловит реальные заголовки/тело через fake fetch.

### R5. Нет инвалидации по требованию
Скрытый пост живёт до 60 с, изменения игрока — до 300 с (WEB-8); тайл ближайшего события считается на клиенте (WEB-2). Решение: `POST /api/revalidate` (секрет) с `revalidateTag`, вызываемый CLI после publish/hide/edit/players update. Не критично до трафика — Wave 2.

### R6. Хрупкая деплой-конфигурация
Пустые обязательные секреты молча становятся `""` (INF-2), нет TLS-обновления (INF-1), статический резолв upstream (INF-3), нет ротации логов (INF-5), build-time `NEXT_PUBLIC_*` не прокинуты (INF-7). Одна точка: `${VAR:?}` в compose + `ops/preflight.sh` (проверка `.env`, DNS, сертификата, health) + чеклист деплоя.

---

## 4. Волны

Размер: S ≤ полдня, M ≤ 1–2 дня, L > 2 дней.

### Wave 0 — до следующего безлюдного прогона редакции

Предусловие (владелец, 5 минут): вернуть `publish: false` до закрытия Wave 0 и одного прогона под присмотром.

**Lane A — права и запуск** (`.claude/settings.json`, `.claude/settings.local.json`, `ops/run-newsroom.sh`, `parser/bin/nr`, генератор preamble + `.claude/agents/*`, `.claude/commands/*`, `.claude/skills/*`)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| A-1 | Изолировать настройки прогона | `--setting-sources project` в `CMD` скрипта; deny `Read(**/.env*)`, `Read(**/session.txt)`, `Bash(cat:*)`, `Bash(docker:*)`, `Bash(git:*)` в project settings (deny сильнее allow). Проверить, что `--chrome` и агенты работают без user-настроек. | S | ARC-1 |
| A-2 | Обёртка CLI вместо `npm run` | `parser/bin/nr` → `exec node --import tsx src/newsroom/cli.ts "$@"` (или dist); allow `Bash(<abs>/parser/bin/nr:*)`, убрать `npm run -s newsroom:*`; заменить вызов в preamble/skills одним изменением генератора. Deny-правила по подкомандам удалить (косметика, ARC-3). | M | SEC-3, ARC-3 |
| A-3 | Отдельный профиль Chrome | Профиль без логинов, расширение Claude in Chrome только в нём; описать в `ops/README.md`. `javascript_tool`/`computer` оставить только тем, кому нужны (scout/data-desk/photo). | S (ops) | SEC-4 |
| A-4 | Промпты: дубли и хуки | `editor.md`: проверка дублей 168 ч и статусы `review`/`approved`; `data-desk.md`: ключ хука `hook:<player-slug>:<hm-event-id>` (без `#fragment`). | S | NR-3, NR-4 |

**Lane B — API** (`api/src/routes/agent/state.ts`, `api/src/middleware/agentSecret.ts`, `api/src/routes/config.ts`, `api/src/routes/agent/players.ts`, `api/src/lib/agentPlayers.ts`, `api/src/lib/fields.ts` + тесты)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| B-1 | Namespace state агентов | `/agent/state/:key` пускает только `^(scout\|newsroom\|tg\|hook\|digest):` (сверить с фактическими ключами CLI); `tg:*` — только GET; `/config` (SYNC) — только ключи парсера (`tg_session`, позиции). Тест: `GET /agent/state/tg_session` → 403. | S | SEC-1, SEC-10, QA-11 |
| B-2 | Результаты: PATCH-семантика | `parseResults` оставляет `undefined`; `currency` по умолчанию и `eventId` только при create; `prizeUsd` пересчитывать только если пришли prize/currency. Тест «повторная отправка без eventSlug сохраняет eventId/seriesName/currency». | S | API-1 |
| B-3 | Валюта — код ISO | `fields.ts`: kind `currency` = `/^[A-Z]{3}$/` и есть в FX-таблице, иначе 400. | S | API-2 (API-часть) |

**Lane C — newsroom CLI** (`parser/src/newsroom/agentApi.ts`, `cards.ts`, `card.ts`, `admin.ts`, `publish.ts`, `cli.ts`(heartbeat) + одна строка в `ops/run-newsroom.sh` — договориться с Lane A, либо мержить C после A)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| C-1 | Аудит записей агентов | `createAgentApi` шлёт `x-agent-name`/`x-agent-note` (из `--agent/--note`) на POST/PUT/PATCH/DELETE; тест на fake fetch. | S | QA-1 |
| C-2 | Stuck-карточки | Свойство `StatusChangedAt` (ставит `write()` при смене статуса), cleanup считает от него; плюс счётчик `Claims` — после N захватов без смены статуса → `review`. | M | NR-1 |
| C-3 | Идемпотентный publish | Перед `POST /agent/posts` проверить пост по `notionPageId`; если уже опубликован — только выставить статус в Notion, текст не слать. Retry Notion-апдейта на 5xx. | S | NR-5 |
| C-4 | Честный heartbeat | CLI пишет прогресс прогона (успешные записи) в `newsroom:run-progress`; `heartbeat --from-run` сам решает `ok` / `fail:nowork`; скрипт вызывает его вместо `--status ok`. | S–M | NR-2 |

Ops-действие владельца в Wave 0: проверить логи API на `GET /agent/state/tg_session`; если логов за весь период нет — завершить TG-сессию парсера в «Активных сеансах» и переавторизовать (`npm run auth`).

### Wave 1 — до первого деплоя

**Lane D — инфраструктура** (`nginx/`, `docker-compose.yml`, `*/Dockerfile`, `parser/.dockerignore`, `ops/` чеклист/preflight)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| D-1 | TLS | `location /.well-known/acme-challenge/` на :80 до редиректа + webroot volume; certbot (контейнер или cron хоста) `renew --deploy-hook "docker compose exec nginx nginx -s reload"`. | M | INF-1 |
| D-2 | Обязательные секреты | `${AGENT_SECRET:?…}`, `${SYNC_SECRET:?…}`, `${NEXTAUTH_SECRET:?…}` и др.; `.env.example` дополнить (`AGENT_SECRET`, `OPENAI_API_KEY`), пароли — hex. | S | INF-2, INF-8, INF-15 |
| D-3 | nginx | `resolver 127.0.0.11 valid=10s` + `set $upstream` в proxy_pass; отдельные location для `/_next/image` и RSC с большим burst; `location ~* ^/agent/`; убрать no-op `proxy_cache_valid`, `server_tokens off`, gzip svg/manifest, www→apex. | M | INF-3, INF-4, INF-10, SEC-5 |
| D-4 | Образы и логи | node 22 LTS во всех Dockerfile; `logging: json-file max-size/max-file` (anchor на все сервисы); `parser/.dockerignore`; build args `NEXT_PUBLIC_SITE_URL`/verification в web; `OPENAI_API_KEY` в parser; `dotenv` → dependencies; healthcheck пути как в compose; mem limits. | M | INF-5, INF-6, INF-7, INF-8, INF-9, INF-11, INF-13, INF-16 |
| D-5 | Чеклист + preflight | `ops/DEPLOY.md` + `ops/preflight.sh`: DNS, сертификат, полнота `.env`, Google OAuth redirect URI, firewall/SSH, RAM для сборки (или сборка образов вне VPS), smoke-тест, первый вход TG, снапшот перед рискованным деплоем. | S | INF чеклист, INF-14 (частично) |

**Lane E — API** (`api/src/routes/festivals.ts`, `events.ts`, `agent/festivals.ts`, новый `api/src/lib/phase.ts`, `comments.ts`, `subscriptions.ts`, `posts.ts`, `index.ts`, `agent/media.ts`, `lib/agentPost.ts`)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| E-1 | Статус из дат | `phase(start,end,tz,now)` в API; списки/детали отдают вычисленный статус; ручной — только override (CANCELLED). Сортировка и фильтры по вычисленной фазе. | M | API-3, WEB-3 (API-часть) |
| E-2 | Привязка аккаунта атомарно | Транзакция, 404 до изменений, 409 если аккаунт привязан к другому игроку. | S | API-5 |
| E-3 | Валидация входа | typeof-проверки id в subscriptions, cursor-массив → 400, P2003 → 404, banned не лайкает; `mediaUrlError` для `/agent/media` и `mediaUrls`. | S | API-7, SEC-9, SEC-8 |
| E-4 | Graceful shutdown | `await server.close()` до `pool.end()`. | S | INF-12 |

**Lane F — web** (`web/src/i18n/routing.ts`, `home-bento.tsx`, `next-event-tile.tsx`, `festival-view.tsx`, `countdown.tsx`, `lib/format.ts`, `lib/queries.ts`, `lib/server-data.ts`, детальные `page.tsx`, тайлы с картинками)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| F-1 | Без авторедиректа локали | `localeDetection: false`. | S | WEB-1 |
| F-2 | Тайл события в SSR | Выбор фестиваля на сервере (из E-1 фазы), на клиенте — только подпись фазы; countdown скрыт, если цель в прошлом; цель — первый ивент в tz площадки. | M | WEB-2, WEB-3 (web-часть) |
| F-3 | Надёжность детальных страниц | `fetchDetail()` helper: encode slug, 404 vs ошибка единообразно; `formatMoney` с try/catch на неизвестной валюте. | S | QA-6, WEB-11, API-2 (web-часть) |
| F-4 | Удалённые картинки | Все тайлы через `isOptimizableSrc`/единый `<RemoteImage>`; LCP-картинка live-tile eager/priority. | S | WEB-6, WEB-5 |

**Lane G — newsroom-эффективность** (`.claude/agents/data-desk.md`, `publisher.md`, `scout.md`, `proofreader.md`, `translator.md`, `.claude/commands/newsroom.md`, `parser/src/newsroom/seen.ts`, `cards.ts`(list props), `media.ts`, `lessons.ts`, `parser/src/telegram/channel.ts`, `ops/run-newsroom.sh`(gtimeout) — **после Wave 0**, т.к. пересекается с Lane A/C)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| G-1 | Бюджет прогона | data-desk шаг 5 — ≤N игроков за прогон или отдельный слот после publish; несколько publisher'ов или облегчённый чеклист для TG-батчей. | S | NR-6, NR-7 |
| G-2 | Дешёвый seen | `seen --check <urls>` вместо выгрузки 2000 URL; свойство `UnknownNames` в карточке вместо `cards get` по сотням; чистка `/tmp/nr-digest-extra.txt` в стадии 0. | M | NR-8, NR-9, NR-10 |
| G-3 | SSRF в `media upload` | `redirect: "manual"` + повторная проверка; DNS-резолв и блок private/CGNAT/link-local. | S | SEC-6 |
| G-4 | Потеря TG-медиа | Ошибка скачивания → позиция не двигается (или пост в review), temp-файл в `finally`; тест. | S | QA-8 |
| G-5 | Мелочи прогона | gtimeout PGID/TERM-trap; README heartbeat; translator «батч из 5»; одинарные кавычки в `--note`; lessons — dedupe, лимит 60 total, приоритет tone.md, коммит только на ожидаемой ветке. | S | NR-11, NR-13, NR-14 |

**Lane H — CI** (`.github/workflows/ci.yml`, `api|parser/eslint.config.*`, `package.json` scripts)

| id | Задача | Фикс | Size | Покрывает |
|---|---|---|---|---|
| H-1 | Минимальный CI | GitHub Actions на push/PR: `npm ci && npm test && tsc --noEmit` ×3, `eslint` web; генерация `contracts.d.ts` + `git diff --exit-code`. Без деплоя из CI. | S | QA-2 |

### Wave 2 — вскоре после деплоя

| id | Задача | Size | Покрывает | Lane |
|---|---|---|---|---|
| W2-1 | On-demand revalidation: `POST /api/revalidate` (секрет) + `revalidateTag`; CLI зовёт после publish/hide/edit/players update | M | WEB-8 | web + parser/cli |
| W2-2 | CSP Report-Only (img/frame-src под Twitch/YouTube/S3), затем enforce | S | SEC-7 | nginx |
| W2-3 | Uptime-мониторинг сайта и API (внешний пинг, алерт в TG) | S | INF-14 | ops |
| W2-4 | Лёгкий `/festivals`: headline/aggregate на сервере или `/festivals/next`; `Cache-Control` на публичных списках; лимит результатов в event detail | M | API-4, API-13 | api |
| W2-5 | Тесты роутов `agent/*`, subscriptions, stories; merge игроков; DMMF-тест полноты RELATIONS в fakePrisma | M | QA-3, QA-13 | api tests |
| W2-6 | Корректор отдельным `claude -p` без `AGENT_SECRET` в env (если владелец решит, что нужен реальный узкий токен) | S | SEC-2/NR-12 | ops |
| W2-7 | Нормализация URL каналов только в API, web берёт готовое | S | QA-4 | api + web |
| W2-8 | Игрок месяца: месяцы по MSK + порог (см. §6) | S | API-6 | api |
| W2-9 | Индексы Subscription/CommentReport; streams-cron — ошибка одной записи не рвёт прогон | S | API-12, API-9 | api |

### Backlog (LOW)

API-8 (каскад лайков при удалении юзера), API-10 (гонка rate limit комментов), API-11 (stories upsert без playerId), QA-5 (разбить `derive.ts`, большие компоненты), QA-7 (`asyncHandler`/`req:any`), QA-9 (мёртвый код: `use-events`, `/events` список, `sumPrizesByPlayer`, `PLAYERS_PAGE`, `NAV_ITEMS`), QA-10 (stories/subscriptions отдают сырые строки), QA-12 (тесты, зависящие от часов), QA-14 (токены типографики, дубли skeleton/Tile), QA-15 (`any` в Notion-коде), WEB-4 (сетка bento при отсутствии тайлов), WEB-7 (счётчики вкладок игроков), WEB-9 (carousel swap), WEB-10 (venue на английском в RU), WEB-12 (middleware → proxy, только после ретеста), SEC-11 (TTL API-токена — ок, заметка), ARC-3 (убрать косметические deny, делается в A-2).

---

## 5. Параллельность

- **Wave 0**: Lane A ∥ Lane B ∥ Lane C. Единственное пересечение — строка heartbeat в `ops/run-newsroom.sh` (C-4); её делает Lane A по контракту «`nr heartbeat --from-run`», либо C мержится после A.
- **Wave 1**: D ∥ E ∥ F ∥ H сразу; G — после Wave 0 (общие файлы с A/C). F-2 зависит от E-1 (поле фазы в ответе API) — F-2 стартует после контракта E-1 (сначала обновить `api/src/contracts` + `contracts.d.ts`).
- **Wave 2**: W2-1 трогает web+parser — отдельно; остальные по одному владельцу файлов.

---

## 6. Вопросы владельцу (с рекомендацией)

1. **`publish: true` сейчас?** — Рекомендую вернуть `false` до закрытия Wave 0 и одного прогона под присмотром, потом включить.
2. **Отдельный профиль Chrome без логинов для редакции?** — Да. Агентам не нужны ваши сессии; Notion идёт через CLI.
3. **Ротация TG-сессии.** — Если логи API не покрывают весь период работы агентов — завершить сессию и переавторизоваться (дёшево, страхует от SEC-1).
4. **Откуда агенты пишут в прод-API?** CLI на вашем Mac → `api.pokerlife.ru/agent/*` через интернет. — Если IP статический — allow-list в `agent-allow.conf`; если нет — SSH-туннель/Tailscale и закрыть `/agent/` снаружи.
5. **Результаты фестивалей (ARC-2): нужен ли пайплайн привязки результатов к ивентам?** — Да, но только для фестивалей в покрытии (data-desk шлёт `eventSlug` после B-2); иначе прятать блок результатов, пока данных нет.
6. **Статус фестиваля из дат, ручной — только override?** — Да (E-1).
7. **Автоопределение языка по браузеру?** — Выключить редирект (F-1); при желании позже — ненавязчивый баннер «Read in English».
8. **Игрок месяца: порог?** — Месяцы по МСК; текущий месяц показывать, когда сумма лидера ≥ $50k или с 8-го числа, иначе предыдущий.
9. **Узкий токен корректора: держать?** — Держать как гигиену; реальную изоляцию (W2-6) делать только если корректор станет читать недоверенные источники.
10. **CI на GitHub Actions (репо на GitHub)?** — Да, минимальный (H-1), без автодеплоя.
11. **Чистка `settings.local.json`.** — Удалить устаревшие одноразовые allow (`npm uninstall …`, `npm install …`) и широкие `cat:*`/`git:*`/`docker exec:*` — они нужны только вам в интерактиве, а A-1 всё равно отрежет их от прогона.
