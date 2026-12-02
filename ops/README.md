# ops — newsroom schedule

The newsroom runs 4 times a day (08:00, 13:00, 18:00, 23:00 local time) on this Mac via launchd.
Each run is a fresh headless Claude Code session:
`ops/run-newsroom.sh` → `claude -p "/newsroom" --chrome --setting-sources project --settings ops/newsroom-settings.json --permission-mode dontAsk --output-format text`.
Logs: `ops/logs/newsroom-YYYYMMDD-HHMM.log` (kept 14 days) and `ops/logs/launchd.log` (skips, lock messages);
`ops/logs/` is git-ignored.

## Install

```bash
mkdir -p ops/logs
cp ops/launchd/ru.pokerlife.newsroom.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ru.pokerlife.newsroom.plist
```

Remove: `launchctl unload ~/Library/LaunchAgents/ru.pokerlife.newsroom.plist`.
Run once by hand: `./ops/run-newsroom.sh --force` (without `--force` a run more than 75 min after a slot is skipped,
see below; `launchctl start ru.pokerlife.newsroom` has no `--force`).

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
4. Runs `claude` under `caffeinate -i` (the Mac does not idle-sleep during a run) with a 2 h limit (see «Time limit»).
5. **`claude` exited 0** — that alone proves nothing (a run where every agent failed also exits 0). The script calls
   `parser/bin/nr heartbeat --from-run --since $RUN_START` with `NEWSROOM_ORCHESTRATOR=1` set only for that command
   (the run and its agents never get that variable, so a misled agent cannot fake a healthy run). The CLI decides the
   status from the progress it counted itself during this run:
   - no progress record, or one started before `--since` (this run's start was never recorded) → `fail:nowork`;
   - at least one successful content write (cards create/update/publish, posts edit, players/festivals/media writes) → `ok`;
   - no writes → `ok` only if no write failed AND the orchestrator's last command was `heartbeat --status idle`
     («the run reached the end»); otherwise `fail:nowork`. So a run where nothing reached the CLI is never green.
6. **`claude` exited non-zero** (124 = time limit, 143 = stopped) — `parser/bin/nr heartbeat --status fail:<code>`.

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
(prefix match; it does not match `parser/bin/nr-admin`). Operator commands: `parser/bin/nr-admin` (no agent guard,
not in the allow-list — the owner confirms each call in the chat).

## Time limit

macOS has no `timeout`. With `gtimeout` (optional: `brew install coreutils`) the script runs
`gtimeout -k 30 7200 caffeinate -i claude …` in the background and `wait`s for it: GNU timeout moves itself into a
new process group (pgid = its pid) and signals that whole group (TERM after 2 h, KILL 30 s later; exit code 124).
Without `gtimeout` a built-in watchdog does the same: `claude` runs in its own process group, after 2 h the group gets
TERM, 30 s later KILL; the exit code is then 124.

Stopping a run (`launchctl stop ru.pokerlife.newsroom`, logout, Ctrl-C by hand): the script's TERM/INT/HUP trap sends
TERM to the claude process group in both modes, waits up to 10 s, then KILLs it, and only then exits (143) and removes
the lock — so the next run never starts beside a claude that is still working.

## Sleep

launchd does not wake the Mac. Slots missed while it sleeps are merged into **one** catch-up run on wake;
the script skips that run if it is more than 75 min late. To get every slot, make the Mac wake itself
shortly before the first one (the others happen while it is awake, or are skipped):

```bash
sudo pmset repeat wakeorpoweron MTWRFSU 07:58:00   # check: pmset -g sched; remove: sudo pmset repeat cancel
```

## Dead-man alert

Who sends what (all via `parser/bin/nr heartbeat`):

| when | command | sent by |
|---|---|---|
| before the run | `--status start` (healthchecks `/start`, resets `newsroom:run-progress`) | the script (the orchestrator's own stage-0 call is then a no-op) |
| last command of a full run | `--status idle` (marks «reached the end»; no ping, no `last-run`) | the orchestrator |
| `claude` exited 0 | `--from-run --since <run start>` → `ok` or `fail:nowork` (see step 5 above) | the script |
| `claude` exited non-zero | `--status fail:<code>` | the script |

Every call except `idle` records `newsroom:last-run` as `{at, status}` (the digest shows «Последний запуск: …
(ok | start — не завершился | fail:N | fail:nowork)») and pings `HEALTHCHECK_URL` if it is set (`/start`, `/fail` for
any `fail:*`, the bare URL for `ok`). The ping is sent even if the API is down (10 s timeout).

Only the script sends the success ping, so a manual `/newsroom` in a chat sends only `start`;
healthchecks.io then sees a start without a success, and the next scheduled run fixes that.

1. Create a free check on https://healthchecks.io — type **Cron**, schedule `0 8,13,18,23 * * *`,
   time zone = this Mac's time zone (System Settings → General → Date & Time), grace time **2 h 30 min**.
2. Put its ping URL into `parser/.env` as `HEALTHCHECK_URL=https://hc-ping.com/<uuid>`.
3. Enable Telegram or email notifications for the check there.

A slot that does not end with a success ping within 2 h 30 min (run failed, timed out, skipped, or the Mac was asleep)
raises an alert.

## Разрешения для ночного запуска

В headless-запуске (`dontAsk`) всё, чего нет в allow-list, запрещается молча. Оркестратору нужно текущее время
в ISO (`NR state set newsroom:data-desk-last --value <ISO now>`), поэтому владельцу нужно добавить в
`.claude/settings.json` → `permissions.allow` строку:

```json
"Bash(date:*)",
```

Вход в CLI — только обёртка `parser/bin/nr` (см. «CLI entry» выше): в `permissions.allow` должна быть строка
`"Bash(/Users/aleks/Documents/PokerLife/parser/bin/nr:*)"`, а старые `"Bash(npm run -s newsroom:*)"`,
`"Bash(cd /Users/aleks/Documents/PokerLife/parser)"` и deny-правила вида `Bash(npm run -s newsroom -- …)` — удалены
(они только косметика: операторские команды отсекает `guard.ts` в CLI).

Временные файлы агентов стадия 0 чистит командой `NR tmp clean` (CLI сам удаляет `/tmp/nr-*.json` и `/tmp/nr-*.txt`,
включая `/tmp/nr-digest-extra.txt`; `notion digest` удаляет этот файл и сам после записи сводки). Правило
`"Bash(rm -f /tmp/nr-*.json)"` в `.claude/settings.json` больше не нужно — его можно удалить (необязательно, оно безвредно).

Проверка перед первым ночным запуском: прогнать `./ops/run-newsroom.sh --force` днём и поискать в логе
отказы в разрешениях.

## Уроки корректора и ветка git

`lessons add` коммитит `newsroom/guides/lessons.md` только когда репозиторий на ожидаемой ветке —
`NEWSROOM_LESSONS_BRANCH` в `parser/.env`, по умолчанию `main`. На другой ветке урок записывается в файл без коммита,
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
  запуск — сначала необновлённые, потом самые давние.
  Агенты не могут записать ключ через `state set`.
- Свойство карточки `UnknownPlayers` (Notion, текст; имена по строке) — игроки из истории, которых нет в базе; пишут
  скауты и авторы, очищает data-desk, когда заводит игроков. Стадия 2b запускается, только если такие карточки есть
  (`NR cards list --unknown-players`). Добавлено `nr-admin notion setup` (проверка без записи: `nr-admin notion setup --plan`).

## Узкий токен корректора (необязательно)

`AGENT_SECRET` даёт CLI полный доступ к `/agent/*`. Для корректора есть узкий токен `AGENT_EDIT_SECRET`
(защита в глубину): API пускает с ним только `GET /agent/posts*`, `GET /agent/recent`, `GET /agent/players`,
`PATCH /agent/posts/:slug/edit` и `GET/PUT /agent/state/` для ключей `scout:proofread` и `newsroom:lessons-log`;
всё остальное — 403 `forbidden`.

- Значение — в серверный `.env` (api) и в `parser/.env` на Mac. Пусто = роль выключена.
- CLI берёт его, когда вызван с флагом `--role editor` (`/Users/aleks/Documents/PokerLife/parser/bin/nr --role editor <команда>`;
  иначе `AGENT_SECRET`; без `AGENT_EDIT_SECRET` тоже `AGENT_SECRET`). Так делает корректор — это прописано в
  `.claude/agents/proofreader.md`. Флаг, а не переменная перед командой: команда по-прежнему начинается с
  `/Users/aleks/Documents/PokerLife/parser/bin/nr` и проходит allow-list в `.claude/settings.json` без новых правил.

## Перед первым деплоем

- [ ] Сменить секреты (новые случайные значения в серверном `.env`, например `openssl rand -hex 32`):
      `SYNC_SECRET`, `NEXTAUTH_SECRET`, `AGENT_SECRET`; `TELEGRAM_API_HASH` — перевыпустить на my.telegram.org.
- [ ] Серверный `.env`: `API_JWT_SECRET` — отдельный случайный секрет токена web → API (api и web берут одно
      значение из `.env`). Без него API работает на `NEXTAUTH_SECRET` и пишет предупреждение в лог при старте.
- [ ] (Необязательно) `AGENT_EDIT_SECRET` — узкий токен корректора, см. раздел выше.
      Те же `SYNC_SECRET`/`AGENT_SECRET` прописать в `parser/.env` на Mac, с которого идут запуски редакции.
- [ ] Серверный `.env`: S3 — европейский бакет и новые ключи (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`,
      `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_URL`); `API_INTERNAL_URL=http://api:4000`; `AGENT_SECRET`.
- [ ] `nginx/agent-allow.conf` — если у Mac статический IP, вписать `allow <IP>;` и `deny all;`
      (пустой файл = `/agent/*` открыт всем, защищает только `AGENT_SECRET`).
- [ ] `newsroom/config.json` → `"publish": false`, пока первый прод-запуск редакции не проверен вручную;
      потом вернуть `true`.
- [ ] Старый parser на сервере: перестать писать устаревшее свойство Notion `Text` (доска редакции
      реорганизована).
- [ ] Бэкапы делает сервер (novps). Перед деплоем с миграцией — сделать снимок в панели novps.
