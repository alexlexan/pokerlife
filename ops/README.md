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

Проверка перед первым ночным запуском: прогнать `./ops/run-newsroom.sh --force` днём и поискать в логе
отказы в разрешениях.

## Бэкапы

Контейнер `pokerlife_backup` (`ops/backup/`) раз в сутки делает `pg_dump` базы, сжимает gzip и кладёт в
`s3://${BACKUP_S3_BUCKET}/backups/db-YYYYMMDD-HHMM.sql.gz` (тот же S3 и те же ключи, что у parser). Хранятся
`BACKUP_KEEP_DAYS` дней (по умолчанию 14); старые удаляются только после успешной заливки нового. Первый бэкап
делается сразу при старте контейнера, дальше — каждые 24 ч. Ошибка дампа или заливки пишется в лог и не
останавливает контейнер: `docker logs pokerlife_backup | grep -E 'backup (ok|FAILED)'`.

Бэкапы кладите в **отдельный приватный бакет** `BACKUP_S3_BUCKET` (создайте его в панели novps без публичного доступа): бакет `S3_BUCKET` отдаёт картинки публично. Если всё же используется общий бакет — проверьте, что `$S3_PUBLIC_URL/backups/<файл>` **не**
открывается без ключей (объекты заливаются без public ACL, но публичная политика бакета это перекроет).

Список бэкапов (на сервере, из корня проекта):

```sh
docker compose run --rm backup sh -c 'aws --endpoint-url "$S3_ENDPOINT" s3 ls "s3://${BACKUP_S3_BUCKET}/backups/"'
```

Восстановление в рабочую базу (сначала остановить api и parser, чтобы они не писали во время заливки):

```sh
docker compose stop api parser
docker compose run --rm backup sh -c 'aws --endpoint-url "$S3_ENDPOINT" s3 cp "s3://${BACKUP_S3_BUCKET}/backups/<file>" -' \
  | gunzip | docker exec -i pokerlife_postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose start api parser
```

Дамп — обычный SQL без `DROP`, поэтому заливать его нужно в **пустую** базу: пересоздать её
(`docker exec pokerlife_postgres sh -c 'dropdb -U "$POSTGRES_USER" "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'`)
перед командой выше.

Проверка восстановления — раз в месяц, во временную базу, рабочую не трогаем:

```sh
docker exec pokerlife_postgres sh -c 'createdb -U "$POSTGRES_USER" restore_drill'
docker compose run --rm backup sh -c 'aws --endpoint-url "$S3_ENDPOINT" s3 cp "s3://${BACKUP_S3_BUCKET}/backups/<свежий file>" -' \
  | gunzip | docker exec -i pokerlife_postgres sh -c 'psql -q -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d restore_drill'
docker exec pokerlife_postgres sh -c 'psql -U "$POSTGRES_USER" -d restore_drill -c "select count(*) from \"Post\""'
docker exec pokerlife_postgres sh -c 'dropdb -U "$POSTGRES_USER" restore_drill'
```

Перед деплоем с миграцией — внеочередной бэкап одним проходом (дамп + заливка + чистка, код выхода ≠ 0 при
ошибке — тогда не деплоить):

```sh
docker compose run --rm backup /backup.sh --once
```

## Перед первым деплоем

- [ ] Сменить секреты (новые случайные значения в серверном `.env`, например `openssl rand -hex 32`):
      `SYNC_SECRET`, `NEXTAUTH_SECRET`, `AGENT_SECRET`; `TELEGRAM_API_HASH` — перевыпустить на my.telegram.org.
      Те же `SYNC_SECRET`/`AGENT_SECRET` прописать в `parser/.env` на Mac, с которого идут запуски редакции.
- [ ] Серверный `.env`: S3 — европейский бакет и новые ключи (`S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`,
      `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `S3_PUBLIC_URL`); `API_INTERNAL_URL=http://api:4000`; `AGENT_SECRET`.
- [ ] `nginx/agent-allow.conf` — если у Mac статический IP, вписать `allow <IP>;` и `deny all;`
      (пустой файл = `/agent/*` открыт всем, защищает только `AGENT_SECRET`).
- [ ] `newsroom/config.json` → `"publish": false`, пока первый прод-запуск редакции не проверен вручную;
      потом вернуть `true`.
- [ ] Старый parser на сервере: перестать писать устаревшее свойство Notion `Text` (доска редакции
      реорганизована).
- [ ] Бэкап: после `docker compose up -d` в `docker logs pokerlife_backup` есть `backup ok`, файл виден в
      `s3://${BACKUP_S3_BUCKET}/backups/` и не открывается по публичной ссылке (см. «Бэкапы»).
