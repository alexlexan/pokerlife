# PokerLife — map

- `web/` — Next.js site (see `web/README.md`, `web/AGENTS.md`); `api/` — Express + Prisma API; `parser/` — TG parser,
  Hendon Mob scraper and the newsroom CLI. Deploy: granite.so (novps) runs images that `.github/workflows/build-image.yml` builds — see
  `ops/DEPLOY.md`; `verify.yml` — checks; `nginx/`, `docker-compose*.yml` — the old single-machine stack (local dev db; not prod).
- Prod vs local: newsroom CLI and runs target prod with `DOTENV_CONFIG_PATH=.env.prod.local` / `--target prod` — see
  `newsroom/guides/operator.md` «Прод или локально» and `ops/DEPLOY.md`.

## Newsroom (AI agents)
- `newsroom/guides/*.md` — **the rules**, one rule in one place. If a prompt and a guide disagree, the guide wins.
  `_agent-preamble.md` is synced into every agent (`node scripts/sync-agent-preamble.mjs`; checked by
  `parser/src/newsroom/preamble.test.ts`) — edit the source, never the copies.
- `.claude/agents/*.md` — **steps**: which guides to read, which CLI commands to run, the report format.
- `.claude/commands/*.md` — operator commands (`/newsroom` orchestrator, `/post`, `/player`, `/series`, `/channel`,
  `/source`, `/media`, `/stream`, `/video`, `/review` — the owner decides cards in review); their shared rules — `newsroom/guides/operator.md`.
- `newsroom/sources/*.md` — one file per news site (header: kind/status/url); `newsroom/config.json` — run settings.
- `ops/README.md` — the scheduled headless runs (launchd → `ops/run-newsroom.sh` 4×/day, `ops/run-release.sh` hourly),
  permissions, heartbeat. On prod an agent step from an operator command runs only via `ops/run-agent.sh` (operator.md).
- CLI: `parser/bin/nr <command>` — agents' only access to Notion and the API (help: run it without arguments);
  `parser/bin/nr-admin` — same commands plus operator-only ones (`parser/src/newsroom/guard.ts`), owner-confirmed.

## Owner-only files (do not edit without being asked)
`.env*`, `parser/session.txt`, `.claude/settings.json`, `.claude/settings.local.json`, `ops/newsroom-settings.json`,
`newsroom/config.json`.
