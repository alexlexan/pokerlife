# ops — newsroom schedule

The newsroom runs 4 times a day (08:00, 13:00, 18:00, 23:00 local time) on this Mac via launchd.
Each run is a fresh headless Claude Code session:
`ops/run-newsroom.sh` → `claude -p "/newsroom" --chrome --setting-sources project --settings ops/newsroom-settings.json --permission-mode dontAsk --output-format text`.
Target: `--target prod` (default, the scheduled runs: granite api + Notion «Редакция», `parser/.env.prod.local`) or
`--target local` (test runs: localhost api + Notion «Редакция — ТЕСТ», `parser/.env`) — fix and test locally, then ship.
One operator task the same way — any /command, or a prompt that names the agent to launch (agents cannot set env vars,
so on prod they run only this way; rules: `newsroom/guides/operator.md` «Прод или локально»):
`ops/run-agent.sh --target prod|local "/player refresh <slug>"` → `ops/logs/agent-<target>-….log`. It never works beside a
run (they share Chrome and the image-search limit, photos.md): see «Operator tasks and runs» below. `nr-admin` steps are
refused there (dontAsk cannot ask the owner): run them by hand with `DOTENV_CONFIG_PATH=.env.prod.local` for prod.
**Env file of a target:** prod — `parser/.env.prod.local`, local — `parser/.env`. Every `parser/.env…` setting below
goes into the env file of the target it is for (the scheduled runs are prod).
Logs: `ops/logs/newsroom-<target>-YYYYMMDD-HHMM.log` (kept 14 days) and `ops/logs/launchd.log` (skips, lock messages);
`ops/logs/` is git-ignored. Every run (full, hourly release, `run-agent.sh`) starts `claude -p` with a known
`--session-id` (line `session: <id>` in the log) and ends its log with `ops/agent-report.mjs <id>` — «## Агенты сессии»:
per subagent its name, type and model, time, tool calls, failed calls and permission denials (first lines), Chrome
classifier retries (count only), and `stopped` / `errors` from its JSON report (no report → the end of its last
message). Rerun it by hand for any session: `node ops/agent-report.mjs <id>`; the full transcripts stay in
`~/.claude/projects/<project>/<id>/subagents/`.

## Install

```bash
mkdir -p ops/logs
cp ops/launchd/ru.pokerlife.newsroom.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ru.pokerlife.newsroom.plist
```

Remove: `launchctl unload ~/Library/LaunchAgents/ru.pokerlife.newsroom.plist`.
Run once by hand: `./ops/run-newsroom.sh --force` (without `--force` a run more than 75 min after a slot is skipped,
see below; `launchctl start ru.pokerlife.newsroom` has no `--force`).

## Hourly release (`ops/run-release.sh`)

Between the full runs, every hour at :30, a short pass does only the tail of the pipeline: `/newsroom release` =
tg (moderation of TG and X drafts) → tg-photo → names → translate → publish → close tabs. The parser brings X posts
every 30 min and TG posts every 5 min; without this pass a post waited for the next full run (up to 5 h).
Scouts, data desk, editor, writers, photo, proofreader, cleanup and digest stay in the full runs (REWRITE cards and
site finds wait for them: the editor works only there).

- **Work check first.** The script asks the CLI for unlocked cards in `draft` (flow tg), `approved`, `illustrated`,
  `translated` and, with `publish: true`, `ready`. None → `release: nothing to do` in `launchd.log`, claude is not
  started (an empty hour costs nothing).
- **Never beside a full run.** It skips while `ops/logs/.lock` exists. Its own lock is `ops/logs/.release-lock`
  (stale after 60 min); a full run that starts while a pass works waits up to 20 min for it.
- **Late-run skip:** more than 20 min after :30 (launchd's on-wake catch-up) → skip.
- **Limit:** 45 min (same watchdog as the full run). **No heartbeat:** the dead-man check, `newsroom:last-run` and the
  full run's `done` marker are left alone. Log: `ops/logs/release-<target>-YYYYMMDD-HHMM.log` (14 days); one line
  per hour in `launchd.log`.

```bash
cp ops/launchd/ru.pokerlife.newsroom-release.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ru.pokerlife.newsroom-release.plist
```

Remove: `launchctl unload ~/Library/LaunchAgents/ru.pokerlife.newsroom-release.plist`.
By hand: `./ops/run-release.sh --force [--target local]`.

## Weekly rules review (`/rules-review`)

Every Monday at 07:00 `ops/run-agent.sh --target prod "/rules-review"` reviews the rule files (guides, agents, commands,
ops docs) with three read-only reviewers: contradictions, a rule written in several places, rules living in an agent
file instead of a guide, stale references and broken card handoffs, lessons to promote into guides, bloat. It edits
nothing. The short list goes to `/tmp/nr-digest-extra.txt`, so the 08:00 run's Notion digest carries it; the full report
is the end of `ops/logs/agent-prod-<date>-07*.log`. The owner decides, the fixes go in a separate PR.
`NR tmp clean` (stage 0) keeps `/tmp/nr-digest-extra.txt` for 7 days, so lines written hours before a digest (this
review, a release pass's `merge`) reach it; `notion digest` removes the file after writing the digest.
The mechanical part (every `NR` command exists, named rule files and «sections» exist, the agent preamble is current)
is not the review's job: `parser/src/newsroom/rules-lint.test.ts` and `preamble.test.ts` check it in CI on every PR.

```bash
cp ops/launchd/ru.pokerlife.rules-review.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ru.pokerlife.rules-review.plist
```

By hand: `./ops/run-agent.sh --target prod "/rules-review"` (or `/rules-review` in a chat — the digest line then waits
for the next full run).

## Operator tasks and runs

`ops/run-agent.sh` and the run scripts never work side by side:
- a task that starts while `ops/logs/.lock` (full run) or `ops/logs/.release-lock` (release pass) is held waits for it
  to finish;
- a running task marks itself with `ops/logs/.agent-<pid>` (a directory, removed when the task exits; several tasks may
  run at once). A full run waits up to 30 min for running tasks, then starts anyway; a release pass skips its hour.
  A mark older than 100 min (the task's limit is 90) is left by a crashed task and is ignored.

## What the script does

1. **Late-run skip.** If it starts more than 75 min after its slot (08/13/18/23), it logs `skip: …` to `launchd.log`
   and exits 0 (no fail ping). This catches launchd's on-wake catch-up while the owner is working.
2. **Lock.** `ops/logs/.lock` (a directory): a second copy prints `already running` and exits 0.
   A lock older than 3 h is left by a crashed run and is removed.
3. **Run start.** Records `RUN_START=$(date +%s)`, exports it as `NEWSROOM_RUN_START` and calls
   `parser/bin/nr heartbeat --status start` itself (healthchecks `/start` + a fresh `newsroom:run-progress`).
   The orchestrator's own `heartbeat --status start` (stage 0 of `/newsroom`) is then a no-op within this run.
   Then starts Chrome in the background (`open -ga "Google Chrome"`, 5 s for the extension to connect):
   the agents read sites through Claude in Chrome (`--chrome`).
4. Runs `claude` under `caffeinate -ims` (no idle sleep; on AC power no system sleep either, lid closed included) with a
   2 h wall-clock limit (see «Time limit»),
   with `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` and `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` (see «Foreground subagents»).
5. **`claude` exited 0** — that alone proves nothing (a run where every agent failed also exits 0). The script calls
   `parser/bin/nr heartbeat --from-run --since $RUN_START` with `NEWSROOM_ORCHESTRATOR=1` set only for that command
   (the run and its agents never get that variable, so a misled agent cannot fake a healthy run). The CLI decides the
   status from the progress it counted itself during this run:
   - no progress record, or one started before `--since` (this run's start was never recorded) → `fail:nowork`;
   - no end-of-run marker → `fail:incomplete`: the orchestrator's last command of a full run is
     `heartbeat --status done`; a run that stopped halfway (e.g. scouts wrote 75 cards, then the session exited before
     the editor) is red however much it wrote;
   - marker present: at least one successful content write (cards create/update/publish, posts edit,
     players/festivals/media writes) → `ok`; no writes → `ok` only if no write failed, otherwise `fail:nowork`.
6. **`claude` exited 124 (time limit) or 143 (stopped)** — `parser/bin/nr heartbeat --status fail:<code>`.
   Any other non-zero exit is judged like step 5 (logged as `claude exited N`): `claude -p` sometimes exits 1 after a
   finished run (`auto_mode_unchecked` for a refused Chrome `javascript_tool` call); a run that really died has no
   `done` marker and still ends `fail:incomplete`.

### Foreground subagents

With `claude -p` the session ends when the orchestrator's turn ends. If it launches subagents in the background
(`run_in_background: true`), it ends its turn while they work; `claude -p` then waits at most 10 min after the last
turn and stops them («Background tasks still running 10m after the last turn …; stopping them»), and every later
stage is lost. Three layers:

- `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` (script): the Agent and Bash tools no longer offer `run_in_background`, so
  every subagent is synchronous. Several Agent calls in one message still run in parallel (checked on 2.1.333:
  two subagents with `sleep 20` each, both started 11:18:39, the parent printed after both; `subagent_stats` →
  `requested.unset: 2, started_in_background: 0`).
- `.claude/commands/newsroom.md`: Agent calls with `run_in_background: false`, a wave = one message, no text-only
  «waiting» turns before «Итоги».
- `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` (script): should anything still run in the background, `claude -p` waits
  for it instead of killing it after 10 min; the script's 2 h limit still bounds the run.

Flags (checked against `claude --help` of Claude Code 2.1.333): `--chrome` turns on Claude in Chrome;
`--permission-mode dontAsk` denies any tool that is not in the allow-list instead of waiting for an answer
that never comes in a headless run. Every tool the agents use must therefore be in `.claude/settings.json`;
a denied call shows up in the run log.

### Settings isolation (`--setting-sources project` + `ops/newsroom-settings.json`)

The run loads **only** the project settings `.claude/settings.json` plus `ops/newsroom-settings.json` (`--settings`).
It does not load `~/.claude/settings.json` (user) or `.claude/settings.local.json` (local, with the owner's broad
`Bash(git:*)`, `Bash(cat:*)`, `Bash(docker …)`, `Bash(npx prisma:*)` allows). Deny beats allow.

- `ops/newsroom-settings.json` — run-only rules: deny reading secrets (`**/.env*`, `**/session.txt`, `~/.ssh`,
  `~/.aws`, `~/.netrc`; a Read deny also blocks `head`/`grep`/`sed` on those paths) and deny `cat`, `git`, `docker`,
  `npm`, `npx`, `node`, `curl`, `wget`, WebFetch, WebSearch. They live here, not in `.claude/settings.json`, so the
  owner's own chats in this repo keep `git` and friends. No agent needs them: `lessons add` commits `lessons.md`
  itself (the CLI runs `git` as a child process, which permission rules do not cover).
- What the user settings used to give and the run would lose: `model` (`opus[1m]`) and `effortLevel` (`medium`) —
  both are set in `ops/newsroom-settings.json` instead; change them there. User plugins (superpowers,
  claude-md-management, mattpocock-skills) are no longer loaded — the newsroom uses only project agents, commands
  and skills (`.claude/`).
- Claude in Chrome is not a setting: `--chrome` turns it on and the extension connects to the Chrome profile it is
  installed in; no user setting is needed. Its tools still have to be allowed in `.claude/settings.json` (they are).
- Login: the run uses the owner's `claude` login (keychain), which is not a setting source. If `claude -p` warns
  «this sign-in can end at any time», create a long-lived token for unattended runs: `claude setup-token`.
- Check after changing permissions: `claude -p "<test prompt>" --setting-sources project --settings ops/newsroom-settings.json --permission-mode dontAsk --model haiku`
  from the repo root, asking it to run `git --version` and Read `.env.example` (both must be denied).

### CLI entry: `parser/bin/nr`

Agents call the CLI as `/Users/aleks/Documents/PokerLife/parser/bin/nr <command>` (absolute path, nothing before it):
the wrapper `cd`s to `parser/`, unsets `NODE_OPTIONS` and `exec`s `ts-node --transpile-only src/newsroom/cli.ts "$@"`
— the same thing `npm run -s newsroom --` does, but every argument lands in the CLI's argv, so npm flags like
`--node-options` cannot be smuggled in. Allow rule: `Bash(/Users/aleks/Documents/PokerLife/parser/bin/nr:*)`
(prefix match; it does not match `parser/bin/nr-admin`). The rule matches only a call that IS one `nr` command: in
`dontAsk` mode a call with `cd … &&`, a shell variable (`B=…; nr … $B/a`), `;`, `|`, `sed … &&` or `$(…)` is denied as a
whole. The preamble (`newsroom/guides/_agent-preamble.md`)
spells out the forbidden forms; long URL lists go through a file: `scout seen <key> --check-file /tmp/nr-*.txt`,
`scout mark <key> --urls-file /tmp/nr-*.txt` (written with the Write tool; the CLI accepts only `/tmp/nr-*`). Operator commands: `parser/bin/nr-admin` (no agent guard,
not in the allow-list — the owner confirms each call in the chat).

## Time limit

A built-in watchdog on the **wall clock**: `claude` runs in its own process group; every 30 s the watchdog compares
`date +%s` with the deadline (start + 2 h; the hourly release: 45 min) and, once past it, sends the group TERM and
KILL 30 s later; the exit code is then 124. A plain `sleep 7200` (and GNU `timeout`) counts only time the Mac is awake,
so a run the Mac slept through would hang for hours and its lock would block the next slots; the wall clock stops it
within 30 s of waking past its deadline.

Stopping a run (`launchctl stop ru.pokerlife.newsroom`, logout, Ctrl-C by hand): the script's TERM/INT/HUP trap sends
TERM to the claude process group, waits up to 10 s, then KILLs it, and only then exits (143) and removes
the lock — so the next run never starts beside a claude that is still working.

## Sleep

During a run `caffeinate -ims` keeps the Mac awake on AC power (lid closed too); on battery macOS may still sleep, and
the wall-clock limit then stops the run after wake. launchd does not wake the Mac. Slots missed while it sleeps are merged into **one** catch-up run on wake;
the script skips that run if it is more than 75 min late. To get every slot, make the Mac wake itself
shortly before the first one (the others happen while it is awake, or are skipped):

```bash
sudo pmset repeat wakeorpoweron MTWRFSU 07:58:00   # check: pmset -g sched; remove: sudo pmset repeat cancel
```

## Dead-man alert

Who sends what (all via `parser/bin/nr heartbeat`):

| when | command | sent by |
|---|---|---|
| before the run | `--status start` (healthchecks `/start`, resets `newsroom:run-progress`) | the script (step 3 of «What the script does») |
| last command of a full run (always, also when stages were skipped) | `--status done` (sets `done: true` on `newsroom:run-progress`: «reached the end»; no ping, no `last-run`; `idle` = old alias) | the orchestrator |
| `claude` exited 0 | `--from-run --since <run start>` → `ok`, `fail:incomplete` (no `done`) or `fail:nowork` (see step 5 above) | the script |
| `claude` exited non-zero | `--status fail:<code>` | the script |

Every call except `done` records `newsroom:last-run` as `{at, status}` (the digest shows «Последний запуск: …
(ok | start — не завершился | fail:N | fail:nowork | fail:incomplete)») and pings `HEALTHCHECK_URL` if it is set (`/start`, `/fail` for
any `fail:*`, the bare URL for `ok`). The ping is sent even if the API is down (10 s timeout).

Only the script sends the success ping, so a manual `/newsroom` in a chat sends only `start`;
healthchecks.io then sees a start without a success, and the next scheduled run fixes that.

1. Create a free check on https://healthchecks.io — type **Cron**, schedule `0 8,13,18,23 * * *`,
   time zone = this Mac's time zone (System Settings → General → Date & Time), grace time **2 h 30 min**.
2. Put its ping URL into `parser/.env.prod.local` (the scheduled runs are prod) as `HEALTHCHECK_URL=https://hc-ping.com/<uuid>`.
3. Enable Telegram or email notifications for the check there.

A slot that does not end with a success ping within 2 h 30 min (run failed, timed out, skipped, or the Mac was asleep)
raises an alert.

## Парсер: сигнал, что жив

TG-парсер на granite после каждого опроса Telegram (раз в 5 мин) пингует `PARSER_HEALTHCHECK_URL`
(`parser/src/lib/liveness.ts`): успех — если подключился к Telegram и прочитал хотя бы один канал; `/fail` — не подключился
(например, сессию отозвали), упали все каналы или опрос бросил ошибку (API недоступен). Без переменной — выключено.

1. На https://healthchecks.io — отдельный check типа **Simple**, period **5 min**, grace **20 min** (подключение к Telegram
   с повторами может идти до ~10 мин, и опрос в это время не пингует).
2. Его ping URL — в Environment ресурса **parser** на granite: `PARSER_HEALTHCHECK_URL=https://hc-ping.com/<uuid>`.
3. Уведомления (Telegram/почта) — там же. Нет пингов 25 мин или пришёл `/fail` → письмо: приём TG-постов встал.

## Разрешения для ночного запуска

В headless-запуске (`dontAsk`) всё, чего нет в allow-list, запрещается молча. В `.claude/settings.json` →
`permissions.allow` уже есть всё, что нужно запуску: `Bash(date:*)` (оркестратору — текущее время в ISO для
`NR state set … --value <ISO now>` и день недели), обёртка `parser/bin/nr`, запись `/tmp/nr-*`, инструменты Claude in
Chrome и Doop (`generate_image`, `search_images`). Файлы `newsroom/…` оркестратор читает инструментами Read/Glob/Grep,
а не `grep`/`ls` в Bash.

Doop — коннектор claude.ai (аккаунт владельца), а не настройка проекта: он доступен в запуске, пока владелец вошёл в
`claude`. Нет коннектора — фоторедактор переходит к следующему пункту порядка (photos.md), запуск не падает.

Вход в CLI — только обёртка `parser/bin/nr` (см. «CLI entry» выше): в `permissions.allow` должна быть строка
`"Bash(/Users/aleks/Documents/PokerLife/parser/bin/nr:*)"` (операторские команды отсекает `guard.ts` в CLI).

Временные файлы агентов стадия 0 чистит командой `NR tmp clean` (CLI сам удаляет `/tmp/nr-*.json` и `/tmp/nr-*.txt` старше 3 часов — свежие могут принадлежать идущей операторской сессии, run-agent или выпуску;
`/tmp/nr-digest-extra.txt` — старше 7 дней: строки для сводки пишут выпуск и `/rules-review` за часы до неё; `notion digest` удаляет этот файл сам после записи сводки).

Проверка перед первым ночным запуском: прогнать `./ops/run-newsroom.sh --force` днём и поискать в логе
отказы в разрешениях.

## Что CLI и API делают сами

- `media upload` отказывает картинкам меньше минимума роли (пороги — `newsroom/guides/photos.md`, там же правила картинок);
  `--allow-small` — только `nr-admin`.
- Публикация (`cards publish`) и `posts edit`, а также записи игроков и серий сами сбрасывают кэш страниц сайта
  (revalidate) — ждать или чистить кэш не нужно.
- `notion cleanup` (этап 13 полного запуска) отвечает счётчиками: `expired` — found/draft, не взятые в работу за 48 ч
  (→ rejected «устарела: …»), `stuck` — застрявшие в работе (→ review «застряла в …»), `overclaimed` — много захватов без
  смены статуса (→ review), `timedOutReview` — review без решения владельца 7 дней от перехода в review (→ rejected «нет решения»),
  `archived` — удалённые старые карточки, `skipped` — карточки, которые меняли во время чистки, `errors` — не обработанные.

## Уроки корректора и ветка git

`lessons add` коммитит `newsroom/guides/lessons.md` только когда репозиторий на ожидаемой ветке —
`NEWSROOM_LESSONS_BRANCH` в env-файле цели (прод — `parser/.env.prod.local`), по умолчанию `main`. На другой ветке урок записывается в файл без коммита,
ответ — `"committed": false` с причиной, в журнале сводки — `uncommitted (<ветка>)`; следующие уроки дописываются
так же (CLI пропускает незакоммиченные строки, только если это строки уроков, прошедшие те же проверки; любая другая
правка файла по-прежнему блокирует `lessons add`, пока владелец её не посмотрит). Закоммить их руками, когда удобно.
Раздел заполнен (60 правил в разделе) — `lessons add` отказывает, корректор сообщает об этом в отчёте; владелец сливает
похожие правила.

## Состояние, которое ведёт CLI

- `newsroom:hm-refreshed` — `{slug: ISO | {at: ISO, failed: true}}`: последняя попытка обновить сводку игрока с Hendon
  Mob. Ставит сам CLI при успешном `players update|upsert` со сводкой (totalLive, bestCash, hmAllTimeRank, hmCountryRank,
  gpiRank) и при `players refresh-failed <slug>` (профиль не открылся: игрок уходит в конец очереди, `lastFailed`);
  игроки, которых больше нет в индексе, при этом вычищаются. `players refresh-queue` выдаёт data-desk до 15 игроков за
  запуск из тех, кому пора: необновлённые, обновлённые 30+ дней назад (раз в месяц, решение владельца 12.12), неудачная
  попытка 7+ дней назад; сначала необновлённые, потом самые давние. Агенты не могут записать ключ через `state set`.
- `newsroom:hm-history-left` — `{slug: {note, at}}`: игроки, у которых история результатов с Hendon Mob загружена не
  полностью (таблица читается кусками ~1000 символов — новый игрок или онлайн-история в 1000+ строк не влезают за раз).
  Пишет и очищает только `players history-left <slug> --note …|--done` (`--note` добавляет пробел к прежней заметке,
  `--replace` заменяет её целиком); data-desk догружает до 3 игроков за сессию статистики (шаг 8а). Агенты не могут
  записать ключ через `state set`.
- Свойство карточки `UnknownPlayers` (Notion, текст; имена по строке) — игроки из истории, которых нет в базе; пишут
  скауты и авторы, очищает data-desk, когда заводит игроков. Этап players запускается, только если такие карточки есть
  (`NR cards list --unknown-players`). Добавлено `nr-admin notion setup` (проверка без записи: `nr-admin notion setup --plan`).
- Свойство карточки `Headline` (Notion, select `title` | `none`) — решение tg-moderator о заголовке TG-поста: `title` —
  заголовок по смыслу в Title (≤70 символов; EN-пост — в TitleEn), переводчик пишет второй язык; `none` — пост без
  заголовка (текст — подпись). Пусто — не решено (старые карточки; сайт берёт короткую первую строку). В отличие от
  UnknownPlayers это свойство обязательное: без него запись решения падает, а не теряется молча — добавь его
  `nr-admin notion setup`. На сайт уходит как Post.title/titleEn или Post.untitled. Правила — `newsroom/guides/tg-titles.md`.

## Токен оператора (`AGENT_ADMIN_SECRET`)

Операторские команды (`OPERATOR_COMMANDS` в `parser/src/newsroom/guard.ts`) запрещает не только CLI агентов, но и API:
с `AGENT_SECRET` маршруты из `adminOnly` (`api/src/middleware/agentSecret.ts`) отвечают 403 — слияние игроков, удаление
результатов, каналы, медиаисточники, стримы, удаление фестивалей, `posts update/hide`, `markets resolve/void`,
`points adjust/check`, запись `tg:*` в `/agent/state`. Их делает только `parser/bin/nr-admin`, который шлёт `AGENT_ADMIN_SECRET`;
`parser/bin/nr` убирает эту переменную из своего окружения до запуска команды.

- Значение — `openssl rand -hex 32`, в Environment api на granite **и** в env-файл цели на Mac (прод — `parser/.env.prod.local`).
  Порядок: сначала granite (после перезапуска api понимает новый токен), потом Mac — иначе nr-admin получит 401.
- Пока переменной нет на api, `AGENT_SECRET` по-прежнему может всё (в логе api при старте — предупреждение).
- Не защищает от агента, прочитавшего env-файл: это держат запреты чтения `.env*` в настройках запусков.

## Узкий токен корректора (необязательно)

`AGENT_SECRET` даёт CLI полный доступ к `/agent/*`. Для корректора есть узкий токен `AGENT_EDIT_SECRET`
(защита в глубину): API пускает с ним только `GET /agent/posts`, `GET /agent/posts/:slug`, `GET /agent/recent`, `GET /agent/players`,
`GET /agent/names`, `GET /agent/names/find`, `POST /agent/names` (словарь имён), `PATCH /agent/posts/:slug/edit` и
`GET/PUT /agent/state/` для ключей `scout:proofread`, `newsroom:lessons-log` и `newsroom:run-progress` (счётчик записей запуска);
всё остальное — 403 `forbidden`.

- Значение — в Environment api на granite и в env-файл цели на Mac (прод — `parser/.env.prod.local`). Пусто = роль выключена.
- CLI берёт его, когда вызван с флагом `--role editor` (`/Users/aleks/Documents/PokerLife/parser/bin/nr --role editor <команда>`;
  иначе `AGENT_SECRET`; без `AGENT_EDIT_SECRET` тоже `AGENT_SECRET`). Так делает корректор — это прописано в
  `.claude/agents/proofreader.md`. Флаг, а не переменная перед командой: команда по-прежнему начинается с
  `/Users/aleks/Documents/PokerLife/parser/bin/nr` и проходит allow-list в `.claude/settings.json` без новых правил.

## Обратная связь и заявки партнёров

Футер сайта → «Сообщить о проблеме» (диалог/шторка) и форма `/partners` пишут в `POST /feedback` (таблица `Feedback`,
скриншот — `POST /feedback/screenshot` → `assets/feedback/<sha1>.<ext>` в том же бакете). Каждая запись зеркалится
в базу Notion «Обратная связь» (статусы Новое / В работе / Готово ведутся там).

- База создаётся один раз: `parser/bin/nr-admin notion setup-feedback` (оператор; создаёт базу под страницей
  `NOTION_DIGEST_PAGE_ID`, печатает id). Интеграция `NOTION_TOKEN` должна иметь доступ к этой странице.
- Environment api на granite: `NOTION_TOKEN`, `NOTION_FEEDBACK_DB_ID=<id>`; для скриншотов api нужны `S3_*`
  (те же, что у parser). Без Notion-переменных отзывы остаются только в БД (в логе api одна строка об этом).
- GitHub Environment (переменные сборки web, `.github/workflows/build-image.yml`): `NEXT_PUBLIC_PARTNERS_EMAIL`, `NEXT_PUBLIC_PARTNERS_TELEGRAM` — блок
  «Напрямую» на `/partners`; оба пустые = блока нет. После изменения — пересобрать web.
- Лимиты: 5 сообщений и 10 скриншотов на IP за 10 минут (429), скрытое поле `website` отсекает ботов.

## Прод: что проверить

Прод — granite (`ops/DEPLOY.md`: переменные, деплой, CLI против прода). Переменные задаются в Environment ресурса
на granite, не в `.env` на сервере. Не подтверждено, что сделано:

- [ ] Секреты сменены после переезда: `SYNC_SECRET`, `NEXTAUTH_SECRET`, `AGENT_SECRET` (как генерировать — DEPLOY.md);
      `TELEGRAM_API_HASH` перевыпущен на my.telegram.org. Новые `SYNC_SECRET`/`AGENT_SECRET` — и в `parser/.env.prod.local`.
- [ ] `API_JWT_SECRET` у api и web (одно значение) — без него API работает на `NEXTAUTH_SECRET` и пишет предупреждение при старте.
- [ ] (Необязательно) `AGENT_EDIT_SECRET` — узкий токен корректора, см. раздел выше.
- [ ] `NOTION_FEEDBACK_DB_ID` (+ `NOTION_TOKEN` у api), `NEXT_PUBLIC_PARTNERS_EMAIL` / `NEXT_PUBLIC_PARTNERS_TELEGRAM` —
      см. «Обратная связь и заявки партнёров».
- [ ] На Mac редакции установлены три launchd-задания — полный запуск, ежечасный выпуск и еженедельное ревью правил (`ops/launchd/*.plist`,
      разделы выше); в `parser/.env.prod.local` есть `HEALTHCHECK_URL`, если нужны алерты о пропущенных запусках.
- [ ] Бэкапы делает сервер (novps). Перед деплоем с миграцией — снимок в панели novps.
