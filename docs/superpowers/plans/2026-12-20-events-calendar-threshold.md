# Календарь серий: уровень CALENDAR — план

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** серии с Main Event от $500k или хайроллером от $10k попадают на /events с полным расписанием, а новости остаются по старому порогу $1M / $25k.

**Architecture:** новое значение `CALENDAR` в enum `FestivalTier` (миграция + API принимает его). Правило — в
`newsroom/guides/coverage.md`; data-desk отбирает и помечает такие серии, не делает по ним анонсов; главред отклоняет
карточки по `CALENDAR`-серии (кроме результата нашего игрока). Сайт не меняется.

**Tech Stack:** Prisma 7 (PostgreSQL), Express 5, vitest; markdown-правила newsroom.

Спека: `docs/superpowers/specs/2026-12-20-events-calendar-threshold-design.md`.
Работа — в worktree (main остаётся на месте: по нему идут запуски newsroom).

---

### Task 1: enum `CALENDAR` в базе и API

**Files:**
- Modify: `api/prisma/schema.prisma` (enum `FestivalTier`, ~строка 374)
- Create: `api/prisma/migrations/20261224120000_festival_tier_calendar/migration.sql`
- Modify: `api/src/routes/agent/festivals.ts:24`
- Test: `api/src/routes/agent/agentRoutes.test.ts` (рядом с тестом «PATCH … stores the canonical zone name», ~строка 210)

- [ ] **Step 1: Падающий тест.** После теста `"PATCH /agent/festivals/:slug stores the canonical zone name …"` добавить:

```ts
  it("PATCH /agent/festivals/:slug accepts tier CALENDAR (calendar-only series, coverage.md)", async () => {
    let written: unknown;
    const r = await call({
      "festival.findUnique": { id: "f1" },
      "festival.update": (a: { data: unknown }) => { written = a.data; return { id: "f1" }; },
    }, "/agent/festivals/x", { method: "PATCH", headers: AGENT, body: { tier: "CALENDAR" } });
    expect(r.status).toBe(200);
    expect(written).toEqual({ tier: "CALENDAR" });
  });
```

- [ ] **Step 2: Тест падает.** `cd api && npx vitest run src/routes/agent/agentRoutes.test.ts -t "tier CALENDAR"` → FAIL, 400 (`tier must be one of …`).

- [ ] **Step 3: API.** В `api/src/routes/agent/festivals.ts:24`:

```ts
  venue: "string", timezone: "string", tier: oneOf(["WHITELIST", "THRESHOLD", "CIS", "CALENDAR"] as const), liveCoverage: "bool",
```

- [ ] **Step 4: Схема.** В `api/prisma/schema.prisma`:

```prisma
enum FestivalTier {
  WHITELIST
  THRESHOLD
  CIS
  /// Calendar only: on /events with its schedule, but no news by itself (newsroom/guides/coverage.md «Серии»)
  CALENDAR
}
```

- [ ] **Step 5: Миграция.** `api/prisma/migrations/20261224120000_festival_tier_calendar/migration.sql`:

```sql
-- Calendar-only series (Main Event from $500k or a high roller from $10k): listed on /events, no news by themselves.
ALTER TYPE "FestivalTier" ADD VALUE 'CALENDAR';
```

- [ ] **Step 6: Клиент и база.** `cd api && npx prisma generate && npx prisma migrate deploy` (локальная база из
  `docker-compose.dev.yml`). Ожидается: `1 migration applied`.

- [ ] **Step 7: Тесты.** `cd api && npx vitest run src/routes/agent/agentRoutes.test.ts` → PASS; `npx tsc --noEmit` → без ошибок.

- [ ] **Step 8: Commit.**

```bash
git add api/prisma/schema.prisma api/prisma/migrations/20261224120000_festival_tier_calendar api/src/routes/agent/festivals.ts api/src/routes/agent/agentRoutes.test.ts
git commit -m "api(festivals): tier CALENDAR — серия только для календаря"
```

### Task 2: правило в coverage.md

**Files:** Modify: `newsroom/guides/coverage.md` (раздел «Серии», после абзаца «**По порогу:** …», строка 34)

- [ ] **Step 1:** После строки `**По порогу:** любая другая серия, если гарантия Main Event от $1,000,000 …` вставить абзац:

```markdown
**Только календарь** (`tier: CALENDAR`; решение владельца, 2026-12-20): любая другая серия, если гарантия Main Event от $500,000 или в ней есть хайроллер с бай-ином от $10,000, но до порога выше не дотягивает. Такую серию заводим в календарь /events с полным расписанием, но в охват новостей она не входит: ни анонса, ни итогов, ни новостей о её турнирах. Результат нашего игрока в ней — повод по правилам «Игроки» и «Приоритет», как в любой серии. Охват новостей — серии с `tier` `WHITELIST`, `THRESHOLD`, `CIS`.
```

- [ ] **Step 2:** Строку 10 («2. Она про серию из охвата (ниже).») оставить — «охват» теперь явно исключает `CALENDAR` абзацем выше.
- [ ] **Step 3:** `cd parser && npx vitest run src/newsroom/rules-lint.test.ts` → PASS.
- [ ] **Step 4: Commit** `git add newsroom/guides/coverage.md && git commit -m "coverage: серии «только календарь» (ME от \$500k / HR от \$10k), без новостей"`

### Task 3: data-desk

**Files:** Modify: `.claude/agents/data-desk.md` (раздел A, шаги 2, 3, 4, 11)

- [ ] **Step 1 (шаг 2):** заменить `Отбери серии по coverage.md (белый список, порог, СНГ — все).` на
  `Отбери серии по coverage.md (белый список, порог, СНГ — все, и «только календарь»).`
- [ ] **Step 2 (шаг 3, JSON):** `"tier":"WHITELIST|THRESHOLD|CIS"` → `"tier":"WHITELIST|THRESHOLD|CIS|CALENDAR"`. Следом,
  после пункта «Если серия уже есть в `NR festivals list` …», добавить пункт:
  `   - `tier` — по coverage.md «Серии»: `CALENDAR` — серия проходит только по порогу «Только календарь».`
- [ ] **Step 3 (шаг 4, анонсы):** `4. Серии из охвата, которые стартуют …` → `4. Серии из охвата новостей (`tier` не `CALENDAR`), которые стартуют …`.
- [ ] **Step 4 (шаг 11):** `Календарь: до 10 серий за запуск, начиная с ближайших;` →
  `Календарь: до 15 серий за запуск — сначала серии охвата новостей, затем `CALENDAR`, в каждой группе начиная с ближайших;`
- [ ] **Step 5:** проверить, что преамбула не тронута: `cd parser && npx vitest run src/newsroom/preamble.test.ts src/newsroom/rules-lint.test.ts` → PASS.
- [ ] **Step 6: Commit** `git add .claude/agents/data-desk.md && git commit -m "data-desk: серии CALENDAR в календарь, без анонсов; до 15 серий за запуск"`

### Task 4: главред и /series

**Files:** Modify: `.claude/agents/editor.md` (шаг 1 и шаг 3), `.claude/commands/series.md:12`

- [ ] **Step 1 (editor, шаг 1):** в конец списка «Собери картину» добавить пункт
  `   - `NR festivals list` — уровни серий (`tier`), для охвата.`
- [ ] **Step 2 (editor, шаг 3):** пункт `- Не по охвату → `rejected`, причина «вне охвата: <коротко>».` дополнить фразой
  после первого предложения: `Серия карточки с `tier: CALENDAR` — вне охвата новостей (coverage.md «Только календарь»), кроме результата нашего игрока.`
- [ ] **Step 3 (series.md):** `` `tier` (`WHITELIST|THRESHOLD|CIS`) `` → `` `tier` (`WHITELIST|THRESHOLD|CIS|CALENDAR` — coverage.md «Серии») ``.
- [ ] **Step 4:** `cd parser && npx vitest run src/newsroom` → PASS.
- [ ] **Step 5: Commit** `git add .claude/agents/editor.md .claude/commands/series.md && git commit -m "editor, /series: уровень CALENDAR — вне охвата новостей"`

### Task 5: проверка и выпуск

- [ ] **Step 1:** `cd api && npm test` и `cd parser && npm test` → всё PASS (вывод показать владельцу).
- [ ] **Step 2:** локально: `parser/bin/nr festivals update <любая локальная серия> --json '{"tier":"CALENDAR"}'` → 200,
  `parser/bin/nr festivals list` показывает `tier: CALENDAR`.
- [ ] **Step 3:** PR из worktree в main; после мержа образ api собирается `build-image.yml`, миграция применяется в
  `entrypoint.sh` (`prisma migrate deploy`). Деплой на прод — по `ops/DEPLOY.md`, с подтверждения владельца.
