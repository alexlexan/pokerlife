#!/bin/zsh
# Hourly release pass: the tail of the newsroom pipeline only — TG/X moderation, photos for media posts without one,
# names, translation, publishing (`/newsroom release`, .claude/commands/newsroom.md). The parser brings X posts every
# 30 min and TG posts every 5 min; without this pass they waited for the next full run (4×/day).
# Called by launchd every hour at :30 (ops/launchd/ru.pokerlife.newsroom-release.plist).
# By hand: ./ops/run-release.sh --force [--target prod|local]
#
# Differences from ops/run-newsroom.sh (see ops/README.md «Hourly release»):
# - starts claude only when there is work: the script asks the CLI for cards in the release statuses first;
# - never runs beside a full run: skips while ops/logs/.lock exists (a full run waits for this pass's own lock);
# - no heartbeat: the dead-man check and newsroom:run-progress belong to the full runs;
# - 45 min limit.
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
[ -f "parser/$ENV_FILE" ] || { echo "$(date '+%F %T') release: parser/$ENV_FILE is missing (target $TARGET)" >&2; exit 2; }
export DOTENV_CONFIG_PATH=$ENV_FILE

LIMIT_SEC=2700            # 45 min: a pass started at :30 ends before the next full run's slot + its 20 min wait
SLOT_MIN=30               # keep in sync with the plist
MAX_LATE_MIN=20

# launchd runs a missed slot once when the Mac wakes up — skip such a catch-up, the next hour runs normally
if [ $FORCE -eq 0 ]; then
  m=$(( 10#$(date +%M) ))
  if [ $m -lt $SLOT_MIN ] || [ $m -gt $(( SLOT_MIN + MAX_LATE_MIN )) ]; then
    echo "$(date '+%F %T') release skip: :$(date +%M) is not within ${MAX_LATE_MIN} min of the :${SLOT_MIN} slot"
    exit 0
  fi
fi

# a full run does all of this itself: never beside it
if [ -d ops/logs/.lock ]; then
  echo "$(date '+%F %T') release skip: a full newsroom run is in progress"
  exit 0
fi
LOCK=ops/logs/.release-lock
if [ -d $LOCK ] && [ -n "$(find $LOCK -maxdepth 0 -mmin +60)" ]; then
  echo "$(date '+%F %T') release: removing a stale lock"
  rm -rf $LOCK
fi
mkdir $LOCK 2>/dev/null || { echo "$(date '+%F %T') release: already running"; exit 0; }
# a full run that took its lock between the check above and ours: leave the work to it
if [ -d ops/logs/.lock ]; then
  rm -rf $LOCK
  echo "$(date '+%F %T') release skip: a full newsroom run just started"
  exit 0
fi

PGID=""
WATCHDOG=""
stop_watchdog() {
  [ -n "$WATCHDOG" ] && kill $WATCHDOG $(pgrep -P $WATCHDOG) 2>/dev/null
  WATCHDOG=""
}
cleanup() {
  stop_watchdog
  rm -rf $LOCK
}
trap cleanup EXIT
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

unset NEWSROOM_ORCHESTRATOR NEWSROOM_RUN_START
NR=/Users/aleks/Documents/PokerLife/parser/bin/nr

# Work check without claude: any unlocked card in a release status. `cards list` prints a JSON array; a card has "id".
# A CLI error (api down) counts as no work — the next hour tries again.
has_cards() { $NR cards list "$@" --limit 1 2>/dev/null | grep -q '"id"'; }
work=""
has_cards --status draft --flow tg && work="$work draft"
has_cards --status approved && work="$work approved"
has_cards --status illustrated && work="$work illustrated"
has_cards --status translated && work="$work translated"
# ready waits for publishing only when publish is on (with publish:false it stays there by design)
if $NR config show 2>/dev/null | grep -q '"publish": *true'; then
  has_cards --status ready && work="$work ready"
fi
if [ -z "$work" ]; then
  echo "$(date '+%F %T') release: nothing to do"
  exit 0
fi

LOG=ops/logs/release-$TARGET-$(date +%Y%m%d-%H%M).log
echo "$(date '+%F %T') target: $TARGET (parser/$ENV_FILE); work:$work" >>"$LOG"
echo "$(date '+%F %T') release: work:$work → $LOG"

open -ga "Google Chrome"
sleep 5

# same session flags as ops/run-newsroom.sh (settings isolation, foreground subagents) — see ops/README.md
export CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1
export CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0
CMD=(claude -p "/newsroom release" --chrome --setting-sources project --settings "$PWD/ops/newsroom-settings.json"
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

echo "$(date '+%F %T') exit $code" >>"$LOG"
echo "$(date '+%F %T') release: exit $code"
find ops/logs -name 'release-*.log' -mtime +14 -delete
exit $code
