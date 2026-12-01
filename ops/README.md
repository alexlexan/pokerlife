# ops — newsroom schedule

The newsroom runs 4 times a day (08:00, 13:00, 18:00, 23:00 local time) on this Mac via launchd.
Each run is a fresh headless Claude Code session:
`ops/run-newsroom.sh` → `claude -p "/newsroom" --chrome --permission-mode dontAsk --output-format text`.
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
3. Starts Chrome in the background (`open -ga "Google Chrome"`, 5 s for the extension to connect):
   the agents read sites through Claude in Chrome (`--chrome`).
4. Sends the success ping itself (`heartbeat --status ok` with `NEWSROOM_ORCHESTRATOR=1` set only for that command) after claude exits 0; the run and its agents never get that variable, so a misled agent cannot fake a healthy run.
5. Runs `claude` under `caffeinate -i` (the Mac does not idle-sleep during a run) with a 2 h limit.
6. If `claude` exits non-zero (124 = time limit), sends `heartbeat --status fail:<code>`.

Flags (checked against `claude --help` of Claude Code 2.1.333): `--chrome` turns on Claude in Chrome;
`--permission-mode dontAsk` denies any tool that is not in the allow-list instead of waiting for an answer
that never comes in a headless run. Every tool the agents use must therefore be in `.claude/settings.json`;
a denied call shows up in the run log.

## Time limit

macOS has no `timeout`. With `gtimeout` (optional: `brew install coreutils`) the script uses
`gtimeout -k 30 7200`. Without it a built-in watchdog does the same: `claude` runs in its own process group,
after 2 h the group gets TERM, 30 s later KILL; the exit code is then 124.

## Sleep

launchd does not wake the Mac. Slots missed while it sleeps are merged into **one** catch-up run on wake;
the script skips that run if it is more than 75 min late. To get every slot, make the Mac wake itself
shortly before the first one (the others happen while it is awake, or are skipped):

```bash
sudo pmset repeat wakeorpoweron MTWRFSU 07:58:00   # check: pmset -g sched; remove: sudo pmset repeat cancel
```

## Dead-man alert

Every full run calls `NR heartbeat --status start` first and `NR heartbeat` last; a failed `claude` run
calls `heartbeat --status fail:<code>`. The heartbeat records `newsroom:last-run` as `{at, status}`
(the digest shows «Последний запуск: … (ok | start — не завершился | fail:N)») and pings `HEALTHCHECK_URL`
if it is set (`/start`, `/fail` or the bare URL for success). The ping is sent even if the API is down
(10 s timeout).

The success heartbeat needs `NEWSROOM_ORCHESTRATOR=1`, so a manual `/newsroom` in a chat sends only `start`
(its final `NR heartbeat` returns an error — expected); healthchecks.io then sees a start without a success,
and the next scheduled run fixes that.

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

Проверка перед первым ночным запуском: прогнать `./ops/run-newsroom.sh --force` днём и поискать в логе
отказы в разрешениях.
