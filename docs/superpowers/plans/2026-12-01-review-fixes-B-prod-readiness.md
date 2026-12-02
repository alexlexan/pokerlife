# Review fixes B — production readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the wave-2 findings of the 2026-12-01 review so the first deploy is safe: server-side rendering talks to the API inside Docker, only nginx is reachable from outside, `/agent/*` has its own limits and an allow-list hook, the DB is backed up daily to S3, an API outage never turns into 404s, and every request/agent write is logged.

**Architecture:** Infra changes in `docker-compose.yml` and `nginx/nginx.conf`; one helper for the API base URL in `web/src/lib/api-url.ts`; localized `error.tsx`/`not-found.tsx` in the App Router; request logging + readiness probe + agent audit log as Express middleware in `api/src/middleware/`.

**Tech Stack:** Docker Compose, nginx, Next.js 16 App Router (read `web/AGENTS.md` and `web/node_modules/next/dist/docs/` before writing Next code), Express 5, Prisma 7, vitest.

**Conventions:** as in plan A (`docs/superpowers/plans/2026-12-01-review-fixes-A-newsroom-safety.md`). Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

### Task 1: Server-side code calls the API by its internal address

**Files:** Create `web/src/lib/api-url.ts`, `web/src/lib/api-url.test.ts`; Modify `web/src/lib/api.ts:1`, `web/src/app/sitemap.ts:5`, `web/src/app/[locale]/posts/[slug]/page.tsx:15,24-29`, `docker-compose.yml` (web env), `.env.example`

- [ ] **Step 1: Failing test** `web/src/lib/api-url.test.ts`

```ts
import { describe, it, expect, afterEach, vi } from "vitest";
import { apiBase } from "./api-url";

afterEach(() => vi.unstubAllEnvs());

describe("apiBase", () => {
  it("on the server prefers the internal URL", () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.pokerlife.ru");
    expect(apiBase(true)).toBe("http://api:4000");
  });
  it("in the browser uses the public URL", () => {
    vi.stubEnv("API_INTERNAL_URL", "http://api:4000");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.pokerlife.ru");
    expect(apiBase(false)).toBe("https://api.pokerlife.ru");
  });
  it("falls back to localhost", () => {
    vi.stubEnv("API_INTERNAL_URL", "");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    expect(apiBase(true)).toBe("http://localhost:4000");
  });
});
```

- [ ] **Step 2: Run** `cd web && npx vitest run src/lib/api-url.test.ts` — FAIL.
- [ ] **Step 3: Implement** `web/src/lib/api-url.ts`

```ts
/**
 * Base URL of the PokerLife API. On the server (SSR, sitemap, metadata) it is the address inside Docker
 * (API_INTERNAL_URL=http://api:4000): no TLS hop, no nginx rate limit keyed on the VPS's own IP.
 * In the browser it is the public NEXT_PUBLIC_API_URL.
 */
export function apiBase(onServer: boolean = typeof window === "undefined"): string {
  const pub = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
  return onServer ? process.env.API_INTERNAL_URL || pub : pub;
}
```

  Replace `const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";` in `lib/api.ts` and `sitemap.ts` with calls to `apiBase()` at request time (`fetch(\`${apiBase()}${path}\`…)`). In `posts/[slug]/page.tsx` drop the local `API_URL` and implement `getPost` with `apiFetchWithError` like the festival page (404 → `null`, other errors → throw).
  `docker-compose.yml` web `environment`: add `API_INTERNAL_URL: http://api:4000`. `.env.example`: document it.
- [ ] **Step 4: Run** `cd web && npx vitest run && npx tsc --noEmit -p .` — PASS. **Commit** `fix(web): SSR calls the API inside Docker (API_INTERNAL_URL)`.

---

### Task 2: Only nginx is public; API limits fit real traffic; `/agent/` has its own lane

**Files:** Modify `docker-compose.yml`, `nginx/nginx.conf`; Create `nginx/agent-allow.conf`

- [ ] **Step 1:** `docker-compose.yml`: in `api` replace `ports: ["4000:4000"]` with `expose: ["4000"]`; in `web` replace `ports: ["3000:3000"]` with `expose: ["3000"]`. Pin `edoburu/pgbouncer:latest` to the current tag (`docker pull edoburu/pgbouncer:latest && docker image inspect …` on the VPS, or use `edoburu/pgbouncer:v1.23.1-p3`; check the tag exists on Docker Hub first).
- [ ] **Step 2:** `nginx/nginx.conf`:

```nginx
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=agent:10m rate=5r/s;
    limit_req_zone $binary_remote_addr zone=web:10m rate=10r/s;
```

  In the API server block, before `location /`:

```nginx
        # Agent write API: own limit; optional IP allow-list in agent-allow.conf
        location /agent/ {
            include /etc/nginx/agent-allow.conf;
            limit_req zone=agent burst=20 nodelay;
            client_max_body_size 2m;
            proxy_pass http://api:4000;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }
```

  and change `limit_req zone=api burst=10 nodelay;` to `burst=40 nodelay;`, web `burst=40`.
  `nginx/agent-allow.conf`:

```nginx
# IPs allowed to call /agent/* (the owner's Mac). Empty = everyone (the AGENT_SECRET still applies).
# Example:
#   allow 203.0.113.7;
#   deny all;
```

  Mount it in the nginx service volumes next to `nginx.conf` (`./nginx/agent-allow.conf:/etc/nginx/agent-allow.conf:ro`).
- [ ] **Step 3: Verify** `docker run --rm -v "$PWD/nginx/nginx.conf:/etc/nginx/nginx.conf:ro" -v "$PWD/nginx/agent-allow.conf:/etc/nginx/agent-allow.conf:ro" nginx:alpine nginx -t` — fails only on missing certs/upstreams is acceptable; syntax errors are not. If docker is not available locally, skip and note it. `docker compose config -q` must pass.
- [ ] **Step 4: Commit** `fix(infra): only nginx is public; realistic rate limits; /agent lane with allow-list hook`.

---

### Task 3: Daily DB backup to S3 — REMOVED (2026-12-01: the server/novps already backs up the DB; owner decision)

**Files:** Create `ops/backup/backup.sh`, `ops/backup/Dockerfile`; Modify `docker-compose.yml`, `.env.example`, `ops/README.md`

- [ ] **Step 1:** `ops/backup/Dockerfile`

```dockerfile
FROM postgres:16-alpine
RUN apk add --no-cache aws-cli
COPY backup.sh /backup.sh
RUN chmod +x /backup.sh
CMD ["/backup.sh"]
```

- [ ] **Step 2:** `ops/backup/backup.sh`

```sh
#!/bin/sh
# Daily pg_dump → gzip → S3 (novps). Keeps BACKUP_KEEP_DAYS days. Runs forever inside the backup container.
set -eu
: "${BACKUP_KEEP_DAYS:=14}"
export AWS_ACCESS_KEY_ID="$S3_ACCESS_KEY" AWS_SECRET_ACCESS_KEY="$S3_SECRET_KEY" AWS_DEFAULT_REGION="${S3_REGION:-us-east-1}"
S3="aws --endpoint-url $S3_ENDPOINT s3"
while true; do
  name="db-$(date -u +%Y%m%d-%H%M).sql.gz"
  if PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -h postgres -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner | gzip -9 | $S3 cp - "s3://$S3_BUCKET/backups/$name"; then
    echo "backup ok: $name"
  else
    echo "backup FAILED: $name" >&2
  fi
  cutoff=$(date -u -d "@$(( $(date +%s) - BACKUP_KEEP_DAYS * 86400 ))" +%Y%m%d)
  $S3 ls "s3://$S3_BUCKET/backups/" | awk '{print $4}' | while read -r f; do
    d=$(echo "$f" | sed -n 's/^db-\([0-9]\{8\}\)-.*/\1/p')
    [ -n "$d" ] && [ "$d" -lt "$cutoff" ] && $S3 rm "s3://$S3_BUCKET/backups/$f"
  done
  sleep 86400
done
```

- [ ] **Step 3:** `docker-compose.yml` service:

```yaml
  backup:
    build: ./ops/backup
    container_name: pokerlife_backup
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
      S3_ENDPOINT: ${S3_ENDPOINT}
      S3_REGION: ${S3_REGION}
      S3_BUCKET: ${S3_BUCKET}
      S3_ACCESS_KEY: ${S3_ACCESS_KEY}
      S3_SECRET_KEY: ${S3_SECRET_KEY}
      BACKUP_KEEP_DAYS: 14
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - internal
```

  (Use the exact S3 variable names the parser service already uses in this compose file.)
- [ ] **Step 4:** `ops/README.md` → section «Бэкапы»: where they are, restore command `aws --endpoint-url $S3_ENDPOINT s3 cp s3://$S3_BUCKET/backups/<file> - | gunzip | docker exec -i pokerlife_postgres psql -U $POSTGRES_USER -d $POSTGRES_DB`, monthly restore drill into a scratch DB, «перед деплоем с миграцией — `docker compose run --rm backup sh -c '…one pass…'`» (give the one-pass command: the loop body without `while`/`sleep`).
- [ ] **Step 5: Verify** `sh -n ops/backup/backup.sh`, `docker compose config -q`. **Commit** `feat(infra): daily Postgres backup to S3 with 14-day retention`.

---

### Task 4: An API outage is an error page, never a 404

**Files:** Modify `web/src/app/[locale]/events/[slug]/page.tsx:59` (and `generateMetadata` there); Create `web/src/app/[locale]/error.tsx`, `web/src/app/[locale]/not-found.tsx`; Modify `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1:** festival page: `if (f === null) notFound(); if (!f) throw new Error("API unavailable: /festivals/" + slug);` — same in `generateMetadata` (return minimal metadata `{ title: SITE_NAME }` when `f === undefined` instead of the not-found metadata).
- [ ] **Step 2:** messages `errorPage`: ru `{ "title": "Что-то пошло не так", "text": "Сервер не ответил. Попробуйте обновить страницу через минуту.", "retry": "Обновить", "notFoundTitle": "Страница не найдена", "notFoundText": "Возможно, её удалили или ссылка с ошибкой.", "home": "На главную" }`; en: `"Something went wrong" / "The server did not respond. Try again in a minute." / "Retry" / "Page not found" / "It may have been removed, or the link is wrong." / "Home"`.
- [ ] **Step 3:** `error.tsx` (client component per Next 16 docs: `"use client"`, props `{ error, reset }` — confirm the prop names in `node_modules/next/dist/docs` for this version) rendering `t("title")`, `t("text")`, a `pill({tone:"solid"})` button calling `reset()`, and a link home; `not-found.tsx` with `notFoundTitle/notFoundText/home`. Use `PAGE` container and the `Tile` component.
- [ ] **Step 4: Verify** `cd web && npx tsc --noEmit -p . && npx eslint src/app`. Manual: stop the API, open `/ru/events/<slug>` → error page with HTTP 500, not 404 (`curl -s -o /dev/null -w "%{http_code}"`). **Commit** `fix(web): API outage renders an error page (500), not 404; localized error/not-found`.

---

### Task 5: Request log, readiness probe, agent audit log

**Files:** Create `api/src/middleware/requestLog.ts`, `api/src/middleware/requestLog.test.ts`; Modify `api/src/index.ts`, `docker-compose.yml` (api healthcheck)

No new dependencies: one JSON line per request on stdout (Docker collects it).

- [ ] **Step 1: Failing test**

```ts
import { describe, it, expect } from "vitest";
import { logLine } from "./requestLog";

describe("logLine", () => {
  it("logs method, path, status, ms and request id", () => {
    const l = JSON.parse(logLine({ method: "GET", path: "/posts", status: 200, ms: 12.3, id: "r1" }));
    expect(l).toMatchObject({ method: "GET", path: "/posts", status: 200, ms: 12, id: "r1" });
  });
  it("adds the field names (not values) of agent writes", () => {
    const l = JSON.parse(logLine({ method: "PATCH", path: "/agent/posts/x/edit", status: 200, ms: 5, id: "r2", body: { title: "secret text", textEn: "x" } }));
    expect(l.agent).toBe(true);
    expect(l.fields).toEqual(["textEn", "title"]);
    expect(JSON.stringify(l)).not.toContain("secret text");
  });
});
```

- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `api/src/middleware/requestLog.ts`

```ts
import type { Request, Response, NextFunction } from "express";
import { randomUUID } from "crypto";

export function logLine(e: { method: string; path: string; status: number; ms: number; id: string; body?: unknown }): string {
  const agentWrite = e.path.startsWith("/agent/") && e.method !== "GET";
  return JSON.stringify({
    t: new Date().toISOString(), id: e.id, method: e.method, path: e.path, status: e.status, ms: Math.round(e.ms),
    ...(agentWrite ? { agent: true, fields: e.body && typeof e.body === "object" ? Object.keys(e.body).sort() : [] } : {}),
  });
}

/** One JSON line per request; X-Request-Id echoed back. Agent writes also list the fields they touched. */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const id = (req.headers["x-request-id"] as string | undefined) ?? randomUUID();
  res.setHeader("X-Request-Id", id);
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    if (req.path === "/health" || req.path === "/health/ready") return;
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    process.stdout.write(`${logLine({ method: req.method, path: req.originalUrl.split("?")[0], status: res.statusCode, ms, id, body: req.body })}\n`);
  });
  next();
}
```

  `api/src/index.ts`: `app.use(requestLog)` right after `express.json(...)`; add

```ts
app.get("/health/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: true });
  } catch {
    res.status(503).json({ ok: false, db: false });
  }
});
```

  `docker-compose.yml` api healthcheck → `http://localhost:4000/health/ready`.
- [ ] **Step 4: Run** `cd api && npx vitest run && npx tsc --noEmit -p .` — PASS; `curl -s localhost:4000/health/ready` → `{"ok":true,"db":true}` (local dev server restarts by itself). **Commit** `feat(api): JSON request log with request id, agent write audit, DB readiness probe`.

---

### Task 6 (owner checklist, no code)

Add to `ops/README.md` «Перед первым деплоем»:
- [ ] rotate `SYNC_SECRET`, `TELEGRAM_API_HASH`, `NEXTAUTH_SECRET`, `AGENT_SECRET` (new random values in the server `.env`);
- [ ] server `.env`: S3 = europe bucket + new keys, `API_INTERNAL_URL=http://api:4000`, `AGENT_SECRET`;
- [ ] fill `nginx/agent-allow.conf` with the Mac's IP if it is static;
- [ ] `newsroom/config.json` `publish` back to `false` until the first prod run is checked;
- [ ] old server parser: stop writing the legacy `Text` property (the Notion desk was reorganised).

Commit `docs(ops): pre-deploy checklist`.

---

## Self-review

Covers review wave 2: SSR via public domain (T1), open ports + limits + /agent lane (T2), backups (T3), outage → 404 (T4), observability + readiness + agent audit (T5), pgbouncer pin (T2), secrets rotation (T6). Sentry deliberately left out until there is production traffic (the JSON log + healthchecks cover the first weeks).
