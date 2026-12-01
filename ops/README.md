# ops — newsroom schedule

The newsroom runs 4 times a day (08:00, 13:00, 18:00, 23:00 local time) on this Mac via launchd.
Each run is a fresh headless Claude Code session: `ops/run-newsroom.sh` → `claude -p "/newsroom"`.
Logs: `ops/logs/newsroom-YYYYMMDD-HHMM.log` (kept 14 days) and `ops/logs/launchd.log`; `ops/logs/` is git-ignored.

## Install

```bash
mkdir -p ops/logs
cp ops/launchd/ru.pokerlife.newsroom.plist ~/Library/LaunchAgents/
launchctl load ~/Library/LaunchAgents/ru.pokerlife.newsroom.plist
```

Remove: `launchctl unload ~/Library/LaunchAgents/ru.pokerlife.newsroom.plist`.
Run once by hand: `launchctl start ru.pokerlife.newsroom` (or `./ops/run-newsroom.sh`).
launchd skips runs while the Mac sleeps; the script holds `caffeinate -i` while a run is going.

Before relying on it, check that `claude -p "/newsroom"` runs headless without permission prompts:
every tool the agents use must be in the allow-list of `.claude/settings.json`.

## Time limit

macOS has no `timeout`. The script caps a run at 2 h with `gtimeout` when it exists
(`brew install coreutils`); without it the run has no time limit and a log line says so.

## Dead-man alert

Every full run calls `NR heartbeat --status start` first and `NR heartbeat` last; a failed `claude` run
calls `heartbeat --status fail:<code>`. The heartbeat records `newsroom:last-run` (shown in the Notion digest)
and pings `HEALTHCHECK_URL` if it is set (`/start`, `/fail` or the bare URL for success).

1. Create a free check on https://healthchecks.io — period 6 h, grace 3 h.
2. Put its ping URL into `parser/.env` as `HEALTHCHECK_URL=https://hc-ping.com/<uuid>`.
3. Enable Telegram or email notifications for the check there.

If no run finishes for 9 h, healthchecks.io alerts you.
