#!/bin/zsh
# Runs one newsroom pass in a fresh Claude Code session. Called by launchd 4×/day (ops/launchd/ru.pokerlife.newsroom.plist).
# By hand: ./ops/run-newsroom.sh --force   (without --force a run far from its slot is skipped, see below)
set -u
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/aleks/Documents/PokerLife || exit 1
mkdir -p ops/logs

LIMIT_SEC=7200
SLOTS=(8 13 18 23)       # keep in sync with StartCalendarInterval in the plist
MAX_LATE_MIN=75

# launchd runs a missed slot once when the Mac wakes up. A catch-up hours later lands while the owner works:
# skip it (exit 0, no fail ping) — the next slot runs normally.
if [ "${1:-}" != "--force" ]; then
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

LOG=ops/logs/newsroom-$(date +%Y%m%d-%H%M).log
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
CMD=(claude -p "/newsroom" --chrome --setting-sources project --settings "$PWD/ops/newsroom-settings.json"
     --permission-mode dontAsk --output-format text)

if command -v gtimeout >/dev/null 2>&1; then
  # GNU timeout puts itself into a NEW process group (pgid = its pid) and signals that whole group on timeout
  # (-k: KILL 30 s after TERM). That group is outside this script's, so a TERM sent to us would miss it: run it in the
  # background, remember the group and `wait` (interruptible, so on_signal runs at once and stops the group).
  gtimeout -k 30 $LIMIT_SEC /usr/bin/caffeinate -i "${CMD[@]}" >>"$LOG" 2>&1 &
  PGID=$!
  wait $PGID
  code=$?
  PGID=""
else
  # built-in watchdog: claude in its own process group (pgid = its pid), killed as a group after LIMIT_SEC
  /usr/bin/perl -e 'setpgrp(0, 0); exec @ARGV or die "exec: $!\n"' /usr/bin/caffeinate -i "${CMD[@]}" >>"$LOG" 2>&1 &
  PGID=$!
  (
    sleep $LIMIT_SEC
    echo "$(date '+%F %T') time limit ${LIMIT_SEC}s reached: stopping the run" >>"$LOG"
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
fi

if [ $code -eq 0 ]; then
  # --from-run: the CLI itself decides ok vs fail:nowork from THIS run's recorded progress (exit 0 alone proves nothing):
  # ok = some writes, or no failed writes and the orchestrator's end-of-run `heartbeat --status idle` marker
  NEWSROOM_ORCHESTRATOR=1 $NR heartbeat --from-run --since $RUN_START >>"$LOG" 2>&1
else
  $NR heartbeat --status "fail:$code" >>"$LOG" 2>&1
fi
find ops/logs -name 'newsroom-*.log' -mtime +14 -delete
exit $code
