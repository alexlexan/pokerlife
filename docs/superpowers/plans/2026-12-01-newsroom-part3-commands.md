# Newsroom Part 3 — operator commands Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The owner manages the newsroom from chat with slash commands — add/update/remove TG channels, players, series, sources and posts — and the command does all the follow-up work (Chrome research, Hendon Mob, photos, DB writes) itself, asking only when something is genuinely ambiguous.

**Architecture:** Each command is a Claude Code slash command in `.claude/commands/` that runs in the owner's chat session (so permission prompts are acceptable and operator CLI calls go through `npm run -s nr-admin -- …`). Commands share one guide `newsroom/guides/operator.md`. Heavy Chrome research is delegated to the existing agents (data-desk, photo-editor, scout, translator) with narrow task texts. Three small code additions: list posts missing EN, a scout trial mode, and a single-card pipeline run in `/newsroom`.

**Tech Stack:** Claude Code slash commands (markdown with `$ARGUMENTS`), the newsroom CLI (`parser/src/newsroom/cli.ts`), Express agent API, vitest.

**Spec:** `docs/superpowers/specs/2026-11-30-newsroom-agents-design.md`, section «Управляющие команды». Out of scope (spec «Позже»): `/rules`, `/newsroom status`, `/comments`.

**Conventions:** `NR` = `cd /Users/aleks/Documents/PokerLife/parser && npm run -s newsroom -- `; `NRA` = `… npm run -s nr-admin -- ` (operator commands: posts hide/update, players merge/results-clear, channels add/remove, media-sources update, notion setup, cleanup --yes). Commit with explicit paths, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

---

## File map

| File | Responsibility |
|---|---|
| `newsroom/guides/operator.md` (new) | shared rules for every operator command |
| `.claude/commands/channel.md` (new) | `/channel add|remove|move` |
| `.claude/commands/player.md` (new) | `/player add|update|refresh|alias|merge|photo` |
| `.claude/commands/series.md` (new) | `/series add|update|live|wrap` |
| `.claude/commands/source.md` (new) | `/source add|pause|resume|remove|check|edit` |
| `.claude/commands/post.md` (new) | `/post <url>|edit|hide|backfill-en` |
| `.claude/commands/media.md` (new) | `/media update` |
| `api/src/routes/agent/posts.ts` + `api/src/lib/agentPost.ts` | `GET /agent/posts?missingEn=true` |
| `parser/src/newsroom/cli.ts` | `posts list --missing-en`, `tg position` |
| `.claude/agents/scout.md` | trial mode (no cards) |
| `.claude/commands/newsroom.md` | `card <id>` single-card run |

---

### Task 1: API + CLI additions

**Files:** Modify `api/src/lib/agentPost.ts` (+test), `api/src/routes/agent/posts.ts`, `parser/src/newsroom/cli.ts`, `parser/src/newsroom/guard.test.ts`

- [ ] **Step 1: Failing test** (`api/src/lib/agentPost.test.ts`)

```ts
import { missingEnWhere } from "./agentPost";

describe("missingEnWhere", () => {
  it("selects published posts with RU text and no EN text", () => {
    expect(missingEnWhere()).toEqual({
      published: true,
      text: { not: null },
      OR: [{ textEn: null }, { textEn: "" }],
    });
  });
});
```

- [ ] **Step 2: Run** `cd api && npx vitest run src/lib/agentPost.test.ts` — FAIL.
- [ ] **Step 3: Implement** in `agentPost.ts`:

```ts
/** Published posts that still need an English version (for /post backfill-en). */
export function missingEnWhere() {
  return { published: true, text: { not: null }, OR: [{ textEn: null }, { textEn: "" }] };
}
```

  In `api/src/routes/agent/posts.ts`, before `router.get("/posts/:slug", …)`:

```ts
// GET /agent/posts?missingEn=true&limit=20 — posts to translate (oldest first)
router.get("/posts", asyncHandler(async (req, res) => {
  if (req.query.missingEn !== "true") {
    res.status(400).json({ error: "only ?missingEn=true is supported" });
    return;
  }
  const limit = parseLimit(req.query.limit, 20, 100);
  const posts = await prisma.post.findMany({
    where: missingEnWhere(),
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: limit,
    select: { slug: true, origin: true, title: true, createdAt: true },
  });
  res.json(posts);
}));
```

  (`parseLimit` from `../../lib/paging`.)
  CLI (`cli.ts`) HELP + cases:

```
posts list --missing-en [--limit N]
tg position <username> [--set N]   (read or set the TG reading position; N = last message id already read)
```

```ts
    case "posts list": {
      if (flags["missing-en"] !== true) throw new Error("posts list needs --missing-en");
      const limit = parseLimit(flags.limit);
      return api().get(`/agent/posts?missingEn=true${limit ? `&limit=${limit}` : ""}`);
    }
    case "tg position": {
      const u = needPos(positional, 0, "<username>").replace(/^@/, "").toLowerCase();
      const key = enc(`tg:${u}`);
      if (typeof flags.set === "string") {
        if (!/^\d+$/.test(flags.set)) throw new Error("--set must be a message id (digits)");
        await api().put(`/agent/state/${key}`, { value: flags.set });
        return { username: u, position: Number(flags.set) };
      }
      const r = await api().get<{ value: string }>(`/agent/state/${key}`).catch((e: any) => { if (e?.status === 404) return null; throw e; });
      return { username: u, position: r ? Number(r.value) : null };
    }
```

  `tg position --set` is an operator action: add `"tg position"` to `OPERATOR_COMMANDS` only when `--set` is given — in `guard.ts`: `if (cmd === "tg position" && flags.set !== undefined) throw …operator…`; test it in `guard.test.ts`.
- [ ] **Step 4: Run** api + parser tests/tsc — PASS. **Commit** `feat(newsroom): posts missing EN list, TG reading position command`.

---

### Task 2: Shared operator guide

**Files:** Create `newsroom/guides/operator.md`

- [ ] **Step 1:** write the file:

```md
# Правила управляющих команд (для Claude в чате владельца)

Команды запускает владелец в чате: `/channel`, `/player`, `/series`, `/source`, `/post`, `/media`. Аргументы — свободный текст в `$ARGUMENTS`.

**CLI.** `NR` = `cd /Users/aleks/Documents/PokerLife/parser && npm run -s newsroom -- `. Операторские действия (скрыть/переписать пост, слить игроков, очистить результаты, привязать/отвязать канал, изменить медиа-источник, выставить позицию чтения TG) — через `NRA` = `cd /Users/aleks/Documents/PokerLife/parser && npm run -s nr-admin -- `. Владелец подтверждает их в окне разрешений — это нормально.

**Сайты.** Только через Chrome (claude-in-chrome), в своей вкладке, закрой её в конце. Никаких fetch/curl/WebFetch по сайтам. Тяжёлый сбор данных отдавай агентам: `data-desk` (Hendon Mob, PokerDiscover, игроки, серии), `photo-editor` (фото), `scout` (пробный обход источника), `translator` (переводы) — через Agent tool с узким заданием «имя: <агент>-cmd; сделай только: …».

**Неоднозначность — спроси, не угадывай** (AskUserQuestion): два кандидата на Hendon Mob; непонятно, игрок это, медиа или стример; канал уже привязан к другому владельцу; слияние, удаление, смена Hendon Mob с удалением результатов. Перед необратимым — покажи, что именно изменится, и спроси.

**Игрок в базе.** Перед созданием — `NR players index`: сверь nameEn, nameRu, aliases (без регистра, с транслитерацией: Кузнецов = Kuznetsov). Нашёлся — дополняй, не создавай второго.

**Отчёт в конце** (коротко, по-русски): что создано/изменено (ссылки `https://pokerlife.ru/ru/players/<slug>`, `/ru/events/<slug>`, `/ru/posts/<slug>`), что найдено, в чём не уверен и что предлагаешь проверить.
```

- [ ] **Step 2: Commit** `docs(newsroom): operator commands guide`.

---

### Task 3: `/channel`

**Files:** Create `.claude/commands/channel.md`

- [ ] **Step 1:** write the command:

```md
---
description: Manage a Telegram channel of the newsroom — add (player/media/streamer, Hendon Mob, backfill), remove, move to another owner.
argument-hint: "add @channel [hendonmob-url | name] [--backfill N] | remove @channel | move @channel <player|media> [--with-posts]"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md` и следуй ему.

## add @канал [ссылка Hendon Mob | имя] [--backfill N]
1. Открой `https://t.me/s/<канал>` в Chrome: название, описание, аватар, 10 последних постов, ID последнего сообщения (из ссылок постов `t.me/<канал>/<id>`).
2. Определи тип: **игрок** (пишет о себе, его игра, его турниры), **медиа** (новости, много игроков), **стример** (анонсы эфиров) — стример = игрок со ссылками Twitch/YouTube. Сомнение → спроси.
3. **Игрок:**
   - Есть в `NR players index` → дополняем его. Нет → запусти `data-desk` с заданием «имя: data-desk-cmd; сделай только: найди игрока <имя/ссылка HM> на Hendon Mob (по ссылке; без ссылки — поиском, выбирай по стране и фото, два похожих → верни обоих, не выбирай), создай через `NR players upsert` с nameEn, nameRu, aliases (ники из канала: <список>), country, region, city, статистикой и рангами, загрузи полную историю результатов (`players results-add`), фото через `NR media upload … --player` и `players update {photoUrl}`». Два кандидата в отчёте → спроси владельца и перезапусти с выбранным.
   - `NRA channels add --json '{"username":"<канал>","playerSlug":"<slug>"}'`.
   - Ссылки Twitch/YouTube из описания канала → `NR players update <slug> --json '{"twitchChannel":"…","youtubeChannel":"…"}'`.
4. **Медиа:** режим `VERBATIM` (пишет сам, тексты оставляем как есть) или `REWRITE` (пересказывает чужие новости — переписываем в нашем тоне); сомнение → спроси. `NRA channels add --json '{"username":"<канал>","mediaSource":{"slug":"<латиница>","name":"…","description":"…","mode":"…"}}'`; аватар — `NR media upload <url аватара> --credit "Telegram" --tag avatar`, затем `NRA media-sources update <slug> --json '{"avatarUrl":"<url>"}'`.
5. Позиция чтения: `NRA tg position <канал> --set <последний ID − N>` (N из `--backfill`, по умолчанию 10).
6. Отчёт по operator.md.

## remove @канал
Покажи владельца канала (`NR media-sources list` / `NR players index`), спроси подтверждение, затем `NRA channels remove <канал>`. Опубликованные посты остаются.

## move @канал <игрок|медиа> [--with-posts]
Как `add` для нового владельца (шаги 3–4, без позиции чтения). С `--with-posts` — `movePosts: true` и `tgChannelId` (возьми из любого поста канала: `NR posts get <slug>`; slug TG-постов вида `tg-<channelId>-<messageId>`). Позицию чтения не трогай.
```

- [ ] **Step 2: Verify** with a dry walk-through: run `/channel add @<real small channel from newsroom TG list>` in a chat **only if the owner asks** — otherwise check that every CLI command in the file exists in `NR` help (`npm run -s newsroom` prints HELP) and matches flags. **Commit** `feat(newsroom): /channel command`.

---

### Task 4: `/player`

**Files:** Create `.claude/commands/player.md`

- [ ] **Step 1:**

```md
---
description: Manage a player — add, update anything (tg, hendonmob, twitch, youtube, names, alias, photo, bio), refresh stats/results, merge duplicates, set photo.
argument-hint: "add <name|HM url> | update <player> <what> | refresh <player> | alias <player> <nick> | merge <keep> <remove> | photo <player> [url]"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<игрок>` — slug, имя или ник: найди в `NR players index` (несколько совпадений → спроси).

## add <имя | ссылка HM>
`data-desk` с заданием из `/channel add` шаг 3 (без канала). Отчёт.

## update <игрок> <что угодно>
Разбери, что именно меняется, и сделай:
| Что | Действие |
|---|---|
| `tg @канал` | как `/channel add @канал` для этого игрока (без поиска на HM): `NRA channels add`, Twitch/YouTube из описания, позиция чтения = последний ID − 10. Старый канал игрока отвяжется сам. |
| `hm <ссылка>` (не было) | `NR players update <slug> --json '{"hendonmobId":"<id из ссылки>"}'`, затем `data-desk`: «загрузи статистику, ранги и полную историю результатов игрока <slug> (results-add, без дублей с ручными)». |
| `hm <ссылка>` (была другая) | Покажи, сколько результатов пришло со старой ссылки (`NR players get <slug>`), спроси подтверждение → `NRA players results-clear <slug> --source HENDONMOB`, `players update {hendonmobId}`, `data-desk` как выше. |
| `twitch <ник>`, `youtube <ссылка>` | `NR players update <slug> --json '{"twitchChannel":"…"}'` / `youtubeChannel`. |
| `ru "…"`, `en "…"`, страна, город | `players update` с `nameRu`/`nameEn`/`country`/`city`. |
| `alias "…"` | добавь к `aliases` (прочитай текущие, не затирай). |
| `bio` | если владелец дал текст — запиши `bioRu`/`bioEn`; если «напиши сам» — составь 2–3 предложения по данным профиля и результатам, покажи владельцу, запиши после «да». |
| `photo <url>` | как `/player photo`. |

## refresh <игрок>
`data-desk`: «только игрок <slug>: обнови статистику, ранги, новые результаты с Hendon Mob, фото, если нет». Отчёт: что изменилось.

## alias <игрок> <ник>
`players update` с дополненным `aliases`.

## merge <оставить> <удалить>
Покажи обоих (`NR players get`): результаты, посты, канал. Спроси подтверждение. `NRA players merge --keep <slug> --remove <slug>`. Отчёт: что перенесено.

## photo <игрок> [url]
С URL: `NR media upload <url> --player <slug> --credit "Фото: <домен>" --source-url <url> --tag portrait` → `NR players update <slug> --json '{"photoUrl":"<url из ответа>"}'`. Без URL: найди по `.claude/skills/image-search/SKILL.md` (Google Images в Chrome, проверка глазами), затем так же.
```

  (Check `players update` accepts `bioRu`/`bioEn`/`aliases`/`city` — read `api/src/routes/agent/players.ts` / `agentPlayers.ts`; if a field is missing from the whitelist, drop that row from the table and note it in the commit.)
- [ ] **Step 2: Commit** `feat(newsroom): /player command`.

---

### Task 5: `/series`

**Files:** Create `.claude/commands/series.md`

- [ ] **Step 1:**

```md
---
description: Manage a series (festival) — add from PokerDiscover/name, update fields, live coverage on/off, wrap-up post.
argument-hint: "add <PokerDiscover url | name> | update <series> <what> | live <series> [on|off] | wrap <series>"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<серия>` — slug или название: `NR festivals list` (несколько → спроси).

## add <ссылка PokerDiscover | название>
`data-desk` с заданием: «имя: data-desk-cmd; сделай только: серия <ссылка/название> — раздел A инструкции для одной серии: festivals sync с полным расписанием (время со смещением площадки, timezone), tier по coverage.md, затем обложка по разделу B (image-search, проверка глазами)». Отчёт со ссылкой `/ru/events/<slug>`.

## update <серия> <что>
Даты, гарантия, площадка, tier, timezone → `NR festivals update <slug> --json '{…}'` (даты `YYYY-MM-DD`). Новая ссылка PokerDiscover или Hendon Mob → обнови `sourceUrl`/`hendonmobId` и запусти `data-desk`: «перечитай расписание серии <slug> по новой ссылке (festivals sync тем же slug)».

## live <серия> [on|off]
`NR festivals update <slug> --json '{"liveCoverage":true}'` (или false). Объясни владельцу: пока включено, каждый `/newsroom` запускает live-скаутов по этой серии.

## wrap <серия>
`data-desk`: «итоговый повод по серии <slug>: создай карточку found (flow data, priority 5, festival <slug>) с итогами: победители главных турниров, наши игроки и их призовые (по результатам серии в базе), общий призовой». Затем предложи владельцу `/newsroom write` или дождаться очередного запуска.
```

- [ ] **Step 2: Commit** `feat(newsroom): /series command`.

---

### Task 6: `/source` + scout trial mode

**Files:** Create `.claude/commands/source.md`; Modify `.claude/agents/scout.md`

- [ ] **Step 1:** in `scout.md` add near the top of the role section:

```md
**Пробный обход.** Если в задании «режим: пробный» — ничего не пиши в Notion и в seen (никаких `cards create`, `scout mark`): найди до 5 подходящих новостей и верни их в отчёте `{"trial":true,"found":[{"url","title","why":"<почему проходит coverage.md или нет>"}],"feed":"<как ты нашёл ленту>"}`.
```

- [ ] **Step 2:** `.claude/commands/source.md`:

```md
---
description: Manage newsroom news sources — add a site (writes newsroom/sources/<site>.md + trial run), pause/resume/remove, edit, check health.
argument-hint: "add <url> | pause|resume|remove <site> | edit <site> <what> | check"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`, `newsroom/sources/README.md` и 2–3 существующих файла источников (формат шапки и текста).

## add <url>
1. Открой сайт в Chrome. Найди ленту новостей (раздел News/Новости), как отличить новые статьи (порядок, даты), что пропускать (казино, промо румов, ставки), язык.
2. Напиши `newsroom/sources/<site>.md` в формате существующих: шапка `site`, `kind: news`, `lang`, `status: active`, `url` (лента) + 2–5 строк «бери / пропускай / как открывать статьи» (если ссылки не извлекаются — «открывай статьи кликом»).
3. Пробный обход: `scout` с заданием «имя: scout-<site>-trial; сайт: <site>; режим: пробный».
4. Покажи владельцу 5 находок с оценкой охвата. Плохо → поправь файл (или `status: paused`) и повтори один раз.

## pause|resume <site>
`status: paused|active` в шапке `newsroom/sources/<site>.md`.

## remove <site>
Спроси подтверждение → удали файл. Seen-ключ `scout:<site>` оставь (не мешает).

## edit <site> <что изменить>
Правь файл источника, затем пробный обход (шаг 3–4 из add).

## check
Для каждого `newsroom/sources/*.md` (кроме README): статус; открывается ли лента (Chrome, по вкладке за раз, медленные сайты — подожди); `NR scout seen <site>` — сколько ссылок; находки за 7 дней — по `NR recent --hours 168` (источник в `sourceUrls` с доменом сайта). Таблица: сайт · статус · открылся · опубликовано за 7 дней · замечание.
```

- [ ] **Step 3: Commit** `feat(newsroom): /source command, scout trial mode`.

---

### Task 7: `/post` + single-card pipeline

**Files:** Create `.claude/commands/post.md`; Modify `.claude/commands/newsroom.md`

- [ ] **Step 1:** `newsroom.md` — add after the stage list:

```md
**card <id>** — прогон одной карточки по всему конвейеру (для `/post`): посмотри её статус (`NR cards get <id>`) и выполняй только нужные этапы по порядку только для неё: found → editor с заданием «только карточка <id>, назначь без лимита» → write → photo → translate → publish. Остальные этапы (scout, data, cleanup, digest, proofread, heartbeat) не запускай.
```

  and in the argument parsing line: «`card <id>` — см. ниже».
- [ ] **Step 2:** `.claude/commands/post.md`:

```md
---
description: Posts — publish a story from a URL/text now, edit a published post, hide it, translate old posts without EN.
argument-hint: "<url | text> [player] | edit <slug> <what> | hide <slug> [reason] | backfill-en"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`.

## <url | текст> [игрок]
1. `NR recent --hours 168` — нет ли уже поста об этом (по ссылке и смыслу). Есть → покажи ссылку и спроси, нужен ли второй.
2. `NR cards create --agent operator --note "команда /post" --json-file /tmp/nr-post-cmd.json` с `{"title":"<рабочий заголовок>","flow":"web","status":"found","priority":5,"source":"<url>","sources":["<url>"],"ru":"<текст владельца или краткое содержание>","players":["<slug игрока, если указан и есть в базе>"]}`. Ответ `existed: true` → карточка уже есть: используй её.
3. Запусти конвейер для неё: `/newsroom card <id>` (выполни инструкции из `.claude/commands/newsroom.md`, режим `card`).
4. Отчёт: ссылка на пост или на каком этапе остановилось и почему.

## edit <slug> <что поправить>
`NR posts get <slug>`. Внеси правку в RU и EN (оба языка — по смыслу правки; оригинал TG-поста не переписывай, только EN). Покажи владельцу «было → стало» для изменённых абзацев, после «да»: `NR posts edit <slug> --agent operator --note "/post edit: <суть>" --json-file /tmp/nr-post-edit.json`.

## hide <slug> [причина]
Покажи заголовок поста, спроси подтверждение → `NRA posts hide <slug>`. Причину упомяни в отчёте.

## backfill-en
`NR posts list --missing-en --limit 100`. Пачками по 5: `translator` с заданием «имя: translator-bf-N; посты (не карточки): <slug…>; для каждого: `NR posts get`, переведи RU → EN (title → titleEn, text → textEn) по glossary.md и lessons.md, запиши `NR posts edit <slug> --agent translator-bf-N --note "backfill-en" --json '{"titleEn":"…","textEn":"…"}'`». Не больше 3 переводчиков одновременно. Отчёт: сколько переведено, какие не удалось.
```

  In `.claude/agents/translator.md` add one line to the task description: «Задание может содержать посты вместо карточек (backfill-en) — тогда работай с `posts get` / `posts edit`, как в задании.»
- [ ] **Step 3: Commit** `feat(newsroom): /post command and single-card pipeline run`.

---

### Task 8: `/media`

**Files:** Create `.claude/commands/media.md`

- [ ] **Step 1:**

```md
---
description: Update a media source (TG media channel) — name, avatar, description, mode VERBATIM/REWRITE.
argument-hint: "update <media> <what>"
---

Аргументы: `$ARGUMENTS`. Прочитай `newsroom/guides/operator.md`. `<медиа>` — slug или имя из `NR media-sources list`.

## update <медиа> <что>
- имя, описание, режим (`VERBATIM` — тексты как есть, `REWRITE` — переписываем) → `NRA media-sources update <slug> --json '{"name":"…","description":"…","mode":"…"}'`.
- аватар `<url>` → `NR media upload <url> --credit "<домен>" --tag avatar`, затем `NRA media-sources update <slug> --json '{"avatarUrl":"<url из ответа>"}'` (агентский API принимает только адреса нашего CDN).
Покажи «было → стало».
```

- [ ] **Step 2: Commit** `feat(newsroom): /media command`.

---

### Task 9: End-to-end check with the owner

- [ ] Ask the owner to try, in a chat: `/source check`, `/player refresh <любой игрок>`, `/series live <серия> off`, `/post edit <slug> <мелкая правка>`; fix any command text that misleads the agent (wrong flag, missing step). Commit fixes `fix(newsroom): operator command wording after the first run`.

## Self-review

Spec «Управляющие команды» coverage: channel add/remove/move (T3), player add/refresh/alias/merge/photo/update table incl. tg/hm/hm-change/twitch/youtube/names/bio/photo (T4), series add/update/live/wrap (T5), source add/pause/resume/remove/check/edit (T6), post url/edit/hide/backfill-en (T7), media update (T8), `--backfill N` via `tg position` (T1+T3). `/backfill players` (one-off aliases/region/ranks/externalId) — covered by `/player refresh` per player; a bulk run = owner asks Claude to run `/player refresh` for all; no separate command (YAGNI). API pieces the spec listed («Что нужно для команд») already exist from Part 1, except posts-missing-EN and the TG position helper (T1).
