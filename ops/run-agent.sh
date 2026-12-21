#!/bin/zsh
# One operator task (a /command or a plain prompt) in a fresh headless Claude Code session, against prod or local —
# for work done by the newsroom agents (data-desk, photo-editor, translator…), which cannot set env vars themselves.
#
#   ./ops/run-agent.sh --target prod  "/player refresh dmitriy-kukhtarev"
#   ./ops/run-agent.sh --target local "/series add EPT Prague 2027"
#
# --target (required): prod — parser/.env.prod.local (granite api, Notion «Редакция»);
#                      local — parser/.env (localhost api, Notion «Редакция — ТЕСТ»).
# Same session flags and run-only settings as ops/run-newsroom.sh. nr-admin (operator: parser/bin/nr-admin) is not
# allowed here — dontAsk cannot ask the owner — so a task that needs it reports the step instead; run those by hand
# (`DOTENV_CONFIG_PATH=.env.prod.local parser/bin/nr-admin …` for prod). No heartbeat. It waits for a running full run
# or release pass, then marks itself busy with ops/logs/.agent-<pid> (several tasks may run side by side): a full run
# waits for it, a release pass skips its slot (ops/README.md «Operator tasks and runs»).
set -u
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/aleks/Documents/PokerLife || exit 1
mkdir -p ops/logs

TARGET=""
TASK=""
while [ $# -gt 0 ]; do
  case "$1" in
    --target) shift; TARGET="${1:-}" ;;
    -*) echo "unknown option: $1" >&2; exit 2 ;;
    *) [ -n "$TASK" ] && { echo "pass the task as ONE quoted argument" >&2; exit 2; }; TASK="$1" ;;
  esac
  shift
done
case "$TARGET" in
  prod)  ENV_FILE=.env.prod.local ;;
  local) ENV_FILE=.env ;;
  *) echo "usage: $0 --target prod|local \"<task>\"" >&2; exit 2 ;;
esac
[ -n "$TASK" ] || { echo "usage: $0 --target prod|local \"<task>\"" >&2; exit 2; }
[ -f "parser/$ENV_FILE" ] || { echo "parser/$ENV_FILE is missing (target $TARGET)" >&2; exit 2; }

# bin/nr runs in parser/, so the path is relative to it; inherited by every nr call of the session and its agents
export DOTENV_CONFIG_PATH=$ENV_FILE
unset NEWSROOM_ORCHESTRATOR NEWSROOM_RUN_START
# foreground subagents only (see ops/run-newsroom.sh: a background agent ends a `claude -p` session early)
export CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1
export CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0

# Never beside a full run or an hourly release pass: they share Chrome and the limit of image-searching agents
# (photos.md «Сколько агентов ищут картинки одновременно»). Wait for both locks; a full-run lock older than 3 h and a
# release lock older than 60 min are left by a crashed run (the same staleness rules as the run scripts).
busy() {
  { [ -d ops/logs/.lock ] && [ -z "$(find ops/logs/.lock -maxdepth 0 -mmin +180)" ]; } ||
    { [ -d ops/logs/.release-lock ] && [ -z "$(find ops/logs/.release-lock -maxdepth 0 -mmin +60)" ]; }
}
if busy; then
  echo "$(date '+%F %T') a newsroom run or release pass is in progress — waiting for it to finish"
  while busy; do sleep 30; done
  echo "$(date '+%F %T') done waiting"
fi

# our mark for the run scripts; older than 100 min (the 90-min limit below) = left by a crashed task
AGENT_LOCK=ops/logs/.agent-$$
mkdir -p $AGENT_LOCK
trap 'rm -rf $AGENT_LOCK' EXIT

LOG=ops/logs/agent-$TARGET-$(date +%Y%m%d-%H%M%S).log
{
  echo "$(date '+%F %T') target: $TARGET (parser/$ENV_FILE)"
  echo "task: $TASK"
} >>"$LOG"
echo "log: $LOG"

open -ga "Google Chrome"
# 90 min wall-clock limit (same watchdog as ops/run-newsroom.sh: `sleep` alone does not count time the Mac sleeps).
# From the owner's chat run this script in the background (Bash run_in_background) — a card through
# writer → photo → translator → publisher takes longer than a foreground Bash call may wait (operator.md).
LIMIT_SEC=5400
DEADLINE=$(( $(date +%s) + LIMIT_SEC ))
# a known session id: ops/agent-report.mjs reads its transcripts after the run (per-agent summary in the log)
SID=$(uuidgen | tr '[:upper:]' '[:lower:]')
echo "session: $SID" >>"$LOG"
/usr/bin/perl -e 'setpgrp(0, 0); exec @ARGV or die "exec: $!\n"' /usr/bin/caffeinate -ims claude -p "$TASK" --chrome \
  --session-id "$SID" --setting-sources project --settings "$PWD/ops/newsroom-settings.json" --permission-mode dontAsk --output-format text >>"$LOG" 2>&1 &
PGID=$!
trap 'kill $WATCHDOG $(pgrep -P $WATCHDOG) 2>/dev/null; kill -TERM -$PGID 2>/dev/null; sleep 5; kill -KILL -$PGID 2>/dev/null; exit 143' INT TERM HUP
(
  while [ $(date +%s) -lt $DEADLINE ]; do sleep 30; done
  echo "$(date '+%F %T') time limit ${LIMIT_SEC}s reached (wall clock): stopping" >>"$LOG"
  kill -TERM -$PGID 2>/dev/null
  sleep 30
  kill -KILL -$PGID 2>/dev/null
) &
WATCHDOG=$!
wait $PGID
code=$?
kill $WATCHDOG $(pgrep -P $WATCHDOG) 2>/dev/null
echo "$(date '+%F %T') exit $code" >>"$LOG"
tail -n 40 "$LOG"
node ops/agent-report.mjs "$SID" 2>&1 | tee -a "$LOG"
find ops/logs -name 'agent-*.log' -mtime +14 -delete
exit $code
