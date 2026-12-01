#!/bin/sh
# pg_dump → gzip → S3 (novps), keeps BACKUP_KEEP_DAYS days.
#   backup.sh          — runs forever inside the backup container: one pass per day
#   backup.sh --once   — one pass (dump + upload + retention), exit code 0 only if the upload succeeded
# No `set -e`: a failed dump/upload/cleanup is logged and the daily loop keeps going.
set -u
: "${BACKUP_KEEP_DAYS:=14}"
: "${BACKUP_INTERVAL:=86400}"
: "${PGHOST:=postgres}"
export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" AWS_DEFAULT_REGION="${S3_REGION:-us-east-1}"
# a PRIVATE bucket for backups (BACKUP_S3_BUCKET); falls back to the media bucket only if not set
PREFIX="s3://${BACKUP_S3_BUCKET:-$S3_BUCKET}/backups"

s3() { aws --endpoint-url "$S3_ENDPOINT" s3 "$@"; }

backup() {
  name="db-$(date -u +%Y%m%d-%H%M).sql.gz"
  tmp="/tmp/$name"
  # Dump to a local file first: a broken dump never reaches S3 as a "good" backup.
  if PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -h "$PGHOST" -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner > "/tmp/dump.sql" \
     && gzip -9 -c /tmp/dump.sql > "$tmp" \
     && s3 cp --only-show-errors "$tmp" "$PREFIX/$name"; then
    echo "$(date -u +%FT%TZ) backup ok: $name ($(wc -c < "$tmp") bytes)"
    rc=0
  else
    echo "$(date -u +%FT%TZ) backup FAILED: $name" >&2
    rc=1
  fi
  rm -f /tmp/dump.sql "$tmp"
  return $rc
}

prune() {
  # busybox date: -d "@<epoch>" is supported
  cutoff=$(date -u -d "@$(( $(date -u +%s) - BACKUP_KEEP_DAYS * 86400 ))" +%Y%m%d) || return 1
  list=$(s3 ls "$PREFIX/") || { echo "$(date -u +%FT%TZ) retention: listing failed" >&2; return 1; }
  echo "$list" | awk '{print $4}' | while read -r f; do
    d=$(echo "$f" | sed -n 's/^db-\([0-9]\{8\}\)-.*/\1/p')
    if [ -n "$d" ] && [ "$d" -lt "$cutoff" ]; then
      s3 rm --only-show-errors "$PREFIX/$f" && echo "$(date -u +%FT%TZ) pruned: $f"
    fi
  done
  return 0
}

once() {
  backup; rc=$?
  # Prune only after a successful upload, so a broken backup run never deletes the last good copies.
  [ $rc -eq 0 ] && { prune || true; }
  return $rc
}

if [ "${1:-}" = "--once" ]; then
  once
  exit $?
fi

# PID 1 in the container: exit promptly on `docker stop` instead of waiting out the sleep.
trap 'exit 0' TERM INT
while true; do
  once || true
  sleep "$BACKUP_INTERVAL" & wait $!
done
