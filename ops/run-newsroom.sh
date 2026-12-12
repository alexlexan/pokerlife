#!/bin/zsh
# Runs one newsroom pass in a fresh Claude Code session. Called by launchd 4×/day (ops/launchd/ru.pokerlife.newsroom.plist).
# By hand: ./ops/run-newsroom.sh --force [--target prod|local]   (without --force a run far from its slot is skipped)
# --target (default prod): which api + Notion database every `parser/bin/nr` call of the run talks to.
#   prod  — parser/.env.prod.local (granite api, Notion «Редакция»); the scheduled runs.
#   local — parser/.env (localhost api, Notion «Редакция — ТЕСТ»); test runs before shipping a fix.
set -u
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/aleks/Documents/PokerLife || exit 1
mkdir -p ops/logs

FORCE=0
TARGET=prod
while [ $# -gt 0 ]; do
  case "$1" in
    --force) FORCE=1 ;;
    --target) shift; TARGET="${1:-}" ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done
case "$TARGET" in
  prod)  ENV_FILE=.env.prod.local ;;
  local) ENV_FILE=.env ;;
  *) echo "--target must be prod or local" >&2; exit 2 ;;
esac
[ -f "parser/$ENV_FILE" ] || { echo "$(date '+%F %T') parser/$ENV_FILE is missing (target $TARGET)" >&2; exit 2; }
# bin/nr runs in parser/, so the path is relative to it; dotenv/config reads DOTENV_CONFIG_PATH. Exported here, it
# reaches every nr call: the heartbeat below and all agents of the claude session.
export DOTENV_CONFIG_PATH=$ENV_FILE

LIMIT_SEC=7200
SLOTS=(8 13 18 23)       # keep in sync with StartCalendarInterval in the plist
MAX_LATE_MIN=75

# launchd runs a missed slot once when the Mac wakes up. A catch-up hours later lands while the owner works:
# skip it (exit 0, no fail ping) — the next slot runs normally.
if [ $FORCE -eq 0 ]; then
  now=$(( 10#$(date +%H) * 60 + 10#$(date +%M) ))
  late=-1
  for h in $SLOTS; do
    [ $(( h * 60 )) -le $now ] && late=$(( now - h * 60 ))
  done
  # before the first slot of the day the last slot was yesterday's
  [ $late -lt 0 ] && late=$(( now + 24 * 60 - SLOTS[-1] * 60 ))
  if [ $late -gt $MAX_LATE_MIN ]; then
    echo "$(date '+%F %T') skip: ${late} min after the scheduled slot (> ${MAX_LATE_MIN}), probably launchd's on-wake catch-up"
    exit 0
  fi
fi

# one run at a time; a lock older than 3 h is left by a crashed run (a run is capped at 2 h)
LOCK=ops/logs/.lock
if [ -d $LOCK ] && [ -n "$(find $LOCK -maxdepth 0 -mmin +180)" ]; then
  echo "$(date '+%F %T') removing a stale lock"
  rm -rf $LOCK
fi
mkdir $LOCK 2>/dev/null || { echo "$(date '+%F %T') already running"; exit 0; }
# until the full traps below: never leave our lock behind (launchctl stop / Ctrl-C while waiting for a release pass)
trap 'rm -rf $LOCK' EXIT
trap 'exit 143' INT TERM HUP

# an hourly release pass (ops/run-release.sh, at :30, 45 min limit) may still be working: our lock already stops new
# ones; wait up to 20 min for the current one to finish (its lock older than 60 min is a crashed pass)
RELEASE_LOCK=ops/logs/.release-lock
for _ in {1..120}; do
  [ -d $RELEASE_LOCK ] || break
  [ -n "$(find $RELEASE_LOCK -maxdepth 0 -mmin +60)" ] && break
  sleep 10
done
[ -d $RELEASE_LOCK ] && echo "$(date '+%F %T') a release pass is still running after 20 min: starting anyway"

LOG=ops/logs/newsroom-$TARGET-$(date +%Y%m%d-%H%M).log
echo "$(date '+%F %T') target: $TARGET (parser/$ENV_FILE)" >>"$LOG"
PGID=""
WATCHDOG=""
# the watchdog subshell and its `sleep` (killed together, so the sleep does not linger for 2 h)
stop_watchdog() {
  [ -n "$WATCHDOG" ] && kill $WATCHDOG $(pgrep -P $WATCHDOG) 2>/dev/null
  WATCHDOG=""
}
cleanup() {
  stop_watchdog
  rm -rf $LOCK
}
trap cleanup EXIT
# launchctl stop / logout: take the whole claude process group down with us BEFORE the lock goes (cleanup on exit) —
# otherwise the next run starts beside a claude that is still working. TERM, up to 10 s for it to finish (launchd
# KILLs this script after its 20 s ExitTimeOut), then KILL.
on_signal() {
  if [ -n "$PGID" ]; then
    kill -TERM -$PGID 2>/dev/null || kill -TERM $PGID 2>/dev/null
    for _ in 1 2 3 4 5 6 7 8 9 10; do
      kill -0 -$PGID 2>/dev/null || kill -0 $PGID 2>/dev/null || break
      sleep 1
    done
    kill -KILL -$PGID 2>/dev/null
    kill -KILL $PGID 2>/dev/null
  fi
  exit 143
}
trap on_signal INT TERM HUP

# The success ping is sent by THIS script after claude exits 0 — never by the run itself, so an agent misled by a
# web page cannot report a dead run as healthy. NEWSROOM_ORCHESTRATOR=1 is set only for that one command below.
unset NEWSROOM_ORCHESTRATOR
NR=/Users/aleks/Documents/PokerLife/parser/bin/nr

# The script records the run start itself (healthchecks /start + a fresh newsroom:run-progress) and remembers its
# epoch: `heartbeat --from-run --since` below trusts only progress started at/after it, so a run whose start failed
# cannot be judged by a previous run's writes. NEWSROOM_RUN_START also makes the orchestrator's own
# `heartbeat --status start` (.claude/commands/newsroom.md, stage 0) a no-op within this run.
RUN_START=$(date +%s)
export NEWSROOM_RUN_START=$RUN_START
$NR heartbeat --status start >>"$LOG" 2>&1

# the agents work in Chrome: start it in the background (no focus) and let the extension connect
open -ga "Google Chrome"
sleep 5

# --setting-sources project: only .claude/settings.json — never the owner's ~/.claude/settings.json or the broad
# .claude/settings.local.json (git, cat, docker…). --settings adds the run-only denies (secrets, git, cat, docker, npm…)
# plus the model/effort that used to come from the user settings; see ops/README.md.
# Subagents must run in the foreground: with `claude -p` a background subagent lets the orchestrator end its turn, and
# the session exits while agents still work (2.12 11:00: «Background tasks still running 10m after the last turn …;
# stopping them» — editor…digest never ran). DISABLE_BACKGROUND_TASKS removes run_in_background from the Agent (and
# Bash) tool, so every wave runs synchronously (parallel calls in one message still run in parallel). Safety net:
# PRINT_BG_WAIT_CEILING_MS=0 — should anything still start in the background, `claude -p` waits for it instead of
# killing it after 10 min; the 2 h watchdog below still bounds the run.
export CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1
export CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0
# a known session id: ops/agent-report.mjs reads its transcripts after the run (per-agent summary in the log)
SID=$(uuidgen | tr '[:upper:]' '[:lower:]')
echo "session: $SID" >>"$LOG"
CMD=(claude -p "/newsroom" --chrome --session-id "$SID" --setting-sources project --settings "$PWD/ops/newsroom-settings.json"
     --permission-mode dontAsk --output-format text)

# Watchdog on the WALL clock. `sleep N` counts only time the Mac is awake (macOS monotonic clock), so a 2 h `sleep`
# never fired while the Mac slept mid-run: night runs hung for 8–15 h and blocked the next slots (5.12–10.12).
# claude runs in its own process group (pgid = its pid); the watchdog checks the deadline every 30 s and takes the
# whole group down (TERM, KILL 30 s later) — also right after a wake past the deadline.
# caffeinate -ims: no idle/disk sleep, and no system sleep on AC power (lid closed included); on battery macOS may
# still sleep — the wall-clock deadline bounds the run then.
DEADLINE=$(( $(date +%s) + LIMIT_SEC ))
/usr/bin/perl -e 'setpgrp(0, 0); exec @ARGV or die "exec: $!\n"' /usr/bin/caffeinate -ims "${CMD[@]}" >>"$LOG" 2>&1 &
PGID=$!
(
  while [ $(date +%s) -lt $DEADLINE ]; do sleep 30; done
  echo "$(date '+%F %T') time limit ${LIMIT_SEC}s reached (wall clock): stopping" >>"$LOG"
  touch $LOCK/timeout
  kill -TERM -$PGID 2>/dev/null
  sleep 30
  kill -KILL -$PGID 2>/dev/null
) &
WATCHDOG=$!
wait $PGID
code=$?
stop_watchdog
[ -e $LOCK/timeout ] && code=124
PGID=""

# claude -p can exit 1 at the very end of a finished run (e.g. «Auto mode could not check some actions … [auto_mode_unchecked]»
# for a refused Chrome javascript call: 10 of 26 runs 5.12–12.12 were marked fail:1 that way after «Итоги»). Any exit
# except a timeout/stop is judged by the run's own recorded progress: no `done` marker → fail:incomplete anyway.
if [ $code -ne 0 ] && [ $code -ne 124 ] && [ $code -ne 143 ]; then
  echo "$(date '+%F %T') claude exited $code: judging the run by its recorded progress" >>"$LOG"
  code=0
fi
if [ $code -eq 0 ]; then
  # --from-run: the CLI itself decides from THIS run's recorded progress (exit 0 alone proves nothing): no
  # `heartbeat --status done` (the orchestrator's last command) → fail:incomplete; done → ok if some writes or no failed
  # writes, else fail:nowork
  NEWSROOM_ORCHESTRATOR=1 $NR heartbeat --from-run --since $RUN_START >>"$LOG" 2>&1
else
  $NR heartbeat --status "fail:$code" >>"$LOG" 2>&1
fi
node ops/agent-report.mjs "$SID" >>"$LOG" 2>&1
find ops/logs -name 'newsroom-*.log' -mtime +14 -delete
exit $code
