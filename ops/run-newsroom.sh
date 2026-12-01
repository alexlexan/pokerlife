#!/bin/zsh
# Runs one newsroom pass in a fresh Claude Code session. Called by launchd 4×/day (ops/launchd/ru.pokerlife.newsroom.plist).
set -u
export PATH="$HOME/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
cd /Users/aleks/Documents/PokerLife || exit 1
mkdir -p ops/logs
LOG=ops/logs/newsroom-$(date +%Y%m%d-%H%M).log

# macOS has no `timeout`; `gtimeout` comes with `brew install coreutils`. Without it the run has no 2 h cap.
if command -v gtimeout >/dev/null 2>&1; then
  LIMIT=(gtimeout 7200)
else
  LIMIT=()
  echo "gtimeout not found: running without a time limit" >>"$LOG"
fi

/usr/bin/caffeinate -i "${LIMIT[@]}" claude -p "/newsroom" --output-format text >>"$LOG" 2>&1
code=$?
if [ $code -ne 0 ]; then
  (cd parser && npm run -s newsroom -- heartbeat --status "fail:$code") >>"$LOG" 2>&1
fi
find ops/logs -name 'newsroom-*.log' -mtime +14 -delete
exit $code
