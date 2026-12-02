# PokerLife «D2 Night Bento» Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перевести `web/` на дизайн D2 Night Bento (тёмная + светлая тема) по спецификации `docs/superpowers/specs/2026-11-30-pokerlife-redesign-d2-design.md`, не трогая API.

**Architecture:** Новые токены в `globals.css` мапятся на shadcn-переменные, поэтому старые утилиты продолжают работать. Вся логика вычислений (рейтинг, отсчёт, группировки, форматирование) — чистые функции в `src/lib/derive.ts`, покрытые Vitest. UI — маленькие компоненты по одному на файл, страницы собираются из них.

**Tech Stack:** Next.js 16 (App Router), React 19, Tailwind v4, next-intl, next-themes, TanStack Query, lucide-react, Vitest (новый, только для `lib/`).

**Соглашения:**
- Все команды выполняются из `web/`, если не сказано иное.
- Удалённые изображения — `<Image unoptimized />` (домены Twitch/YouTube не в `remotePatterns`).
- Контейнер страницы — константа `PAGE` из `src/lib/ui.ts`.
- «Игрок месяца» = игрок с max `totalLive` (решение пользователя; месячных данных в API нет).
- Колокольчики подписки (`BellPlus`/`BellOff`) из незакоммиченных правок пользователя сохраняются.

---

## File Structure

```
web/
  vitest.config.ts                         NEW  alias @ → src
  messages/{ru,en}.json                    MOD  новые ключи (скрипт-мердж)
  src/app/globals.css                      REWRITE токены, утилиты, атмосфера
  src/app/[locale]/layout.tsx              MOD  шрифты Onest+Unbounded, аура, зерно, таб-бар
  src/app/[locale]/page.tsx                REWRITE главная (bento + лента + сайдбар)
  src/app/[locale]/players/page.tsx        REWRITE
  src/app/[locale]/players/[slug]/page.tsx REWRITE
  src/app/[locale]/events/page.tsx         REWRITE
  src/app/[locale]/streams/page.tsx        REWRITE
  src/lib/derive.ts (+ derive.test.ts)     NEW  чистые функции
  src/lib/ui.ts                            NEW  PAGE
  src/components/providers.tsx             MOD  defaultTheme="dark"
  src/components/header.tsx                REWRITE
  src/components/mobile-tab-bar.tsx        NEW
  src/components/theme-toggle.tsx          REWRITE кнопка-переключатель
  src/components/auth-button.tsx           MOD  стиль
  src/components/ui/{tile,live-badge,glass-pill,chip,segmented-tabs,search-field,stat-tile,avatar,page-heading}.tsx NEW
  src/components/stories/{stories-section,story-card}.tsx MOD
  src/components/feed/{post-card,posts-feed}.tsx REWRITE, post-modal.tsx MOD
  src/components/streams/live-tile.tsx     NEW
  src/components/home/{home-bento,month-player-tile,next-event-tile,home-sidebar}.tsx NEW
  src/components/players/{player-tile,player-row,subscribe-button,result-row,earnings-chart}.tsx NEW
  src/components/events/{countdown,event-tile,event-row,featured-festival}.tsx NEW
  DELETE: hero-section, featured-player-card, scroll-to-feed-button, streams-carousel, stream-card,
          player-card, event-card, festival-card, feed/category-colors.ts, feed/feed-filters.tsx
```

---

### Task 0: Ветка и Vitest

**Files:**
- Create: `web/vitest.config.ts`
- Modify: `web/package.json` (scripts, devDependencies)

- [ ] **Step 1: Ветка**

```bash
cd /Users/aleks/Documents/PokerLife && git checkout -b redesign/d2
```
Expected: `Switched to a new branch 'redesign/d2'` (незакоммиченные правки пользователя переезжают вместе с веткой).

- [ ] **Step 2: Установить Vitest**

```bash
cd web && npm i -D vitest@^3
```

- [ ] **Step 3: Конфиг**

<!-- file: web/vitest.config.ts -->
```ts
import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
```

- [ ] **Step 4: Скрипт** — в `web/package.json` в `"scripts"` добавить `"test": "vitest run"`:

```bash
npm pkg set scripts.test="vitest run"
```

- [ ] **Step 5: Commit**

```bash
git add web/vitest.config.ts web/package.json web/package-lock.json
git commit -m "chore(web): add vitest for lib unit tests"
```

---

### Task 1: `lib/derive.ts` — чистые функции (TDD)

**Files:**
- Create: `web/src/lib/derive.test.ts`, `web/src/lib/derive.ts`, `web/src/lib/ui.ts`

- [ ] **Step 1: Тесты**

<!-- file: web/src/lib/derive.test.ts -->
```ts
import { describe, it, expect } from "vitest";
import {
  rankByEarnings, topLiveStream, liveStreamsByViewers, livePlayerSlugs, streamUrl,
  nextFestival, countdownParts, earningsByYear, finalTables, bestResult,
  groupFestivalsByMonth, festivalMinBuyIn, festivalDayProgress, slugGradient,
  postTitleAndExcerpt, formatMoney, formatCount, formatDateRange, isNavActive, relativeTime,
} from "./derive";
import type { Player, Stream, Festival, PlayerResult, TournamentEvent } from "@/types/api";

const player = (o: Partial<Player>): Player => ({
  id: "p", slug: "p", nameEn: "P", nameRu: null, country: null, flagEmoji: null, photoUrl: null,
  totalLive: null, totalOnline: null, bestCash: null, tgChannel: null, twitchChannel: null,
  youtubeChannel: null, hendonmobId: null, ...o,
});
const stream = (o: Partial<Stream>): Stream => ({
  id: "s", channelId: "c", channelName: "c", platform: "TWITCH", isLive: false, title: null,
  viewerCount: null, thumbnailUrl: null, player: null, ...o,
});
const festival = (o: Partial<Festival>): Festival => ({
  id: "f", slug: "f", nameEn: "F", nameRu: null, series: null, location: null, country: null,
  startDate: null, endDate: null, status: "UPCOMING", events: [], ...o,
});
const result = (o: Partial<PlayerResult>): PlayerResult => ({
  id: "r", position: null, prize: null, currency: "USD", date: null, country: null,
  tournamentName: null, seriesName: null, ...o,
});
const tEvent = (o: Partial<TournamentEvent>): TournamentEvent => ({
  id: "e", slug: "e", nameEn: "E", startDate: null, endDate: null, buyIn: null, currency: null,
  status: "UPCOMING", ...o,
});

describe("rankByEarnings", () => {
  it("sorts by totalLive desc, nulls last, without mutating input", () => {
    const input = [player({ slug: "a", totalLive: 10 }), player({ slug: "b" }), player({ slug: "c", totalLive: 30 })];
    expect(rankByEarnings(input).map((p) => p.slug)).toEqual(["c", "a", "b"]);
    expect(input[0].slug).toBe("a");
  });
});

describe("streams", () => {
  const list = [
    stream({ id: "1", isLive: true, viewerCount: 5 }),
    stream({ id: "2", isLive: false, viewerCount: 99 }),
    stream({ id: "3", isLive: true, viewerCount: 50, player: { slug: "vetrov", nameEn: "V", nameRu: null, photoUrl: null, flagEmoji: null } }),
  ];
  it("topLiveStream picks the live stream with most viewers", () => {
    expect(topLiveStream(list)?.id).toBe("3");
  });
  it("topLiveStream returns null when nobody is live", () => {
    expect(topLiveStream([stream({})])).toBeNull();
  });
  it("liveStreamsByViewers drops offline and sorts desc", () => {
    expect(liveStreamsByViewers(list).map((s) => s.id)).toEqual(["3", "1"]);
  });
  it("livePlayerSlugs collects slugs of live players", () => {
    expect([...livePlayerSlugs(list)]).toEqual(["vetrov"]);
  });
  it("streamUrl builds platform links", () => {
    expect(streamUrl(stream({ channelId: "pokerlife" }))).toBe("https://twitch.tv/pokerlife");
    expect(streamUrl(stream({ platform: "YOUTUBE", channelId: "UC123" }))).toBe("https://www.youtube.com/channel/UC123/live");
  });
});

describe("nextFestival", () => {
  it("returns the soonest festival starting after now", () => {
    const now = Date.parse("2026-11-30T00:00:00Z");
    const list = [
      festival({ slug: "past", startDate: "2026-11-01T00:00:00Z" }),
      festival({ slug: "later", startDate: "2027-01-09T00:00:00Z" }),
      festival({ slug: "soon", startDate: "2026-12-04T00:00:00Z" }),
      festival({ slug: "tbd" }),
    ];
    expect(nextFestival(list, now)?.slug).toBe("soon");
  });
});

describe("countdownParts", () => {
  it("splits remaining time into days, hours, minutes", () => {
    expect(countdownParts("2026-12-04T14:22:30Z", Date.parse("2026-12-01T00:00:00Z"))).toEqual({ days: 3, hours: 14, minutes: 22 });
  });
  it("clamps to zero in the past", () => {
    expect(countdownParts("2020-01-01T00:00:00Z", Date.parse("2026-01-01T00:00:00Z"))).toEqual({ days: 0, hours: 0, minutes: 0 });
  });
});

describe("results", () => {
  const rs = [
    result({ id: "a", date: "2024-05-01", prize: 100, position: 12 }),
    result({ id: "b", date: "2026-11-12", prize: 1000, position: 1 }),
    result({ id: "c", date: "2026-02-01", prize: 50, position: 9 }),
    result({ id: "d", date: null, prize: 999 }),
  ];
  it("earningsByYear sums prizes per year ascending and skips undated", () => {
    expect(earningsByYear(rs)).toEqual([{ year: 2024, total: 100 }, { year: 2026, total: 1050 }]);
  });
  it("finalTables counts positions 1..9", () => {
    expect(finalTables(rs)).toBe(2);
  });
  it("bestResult returns the largest prize", () => {
    expect(bestResult(rs)?.id).toBe("b");
    expect(bestResult([])).toBeNull();
  });
});

describe("festivals", () => {
  it("groupFestivalsByMonth keeps input order inside month groups", () => {
    const groups = groupFestivalsByMonth(
      [festival({ slug: "a", startDate: "2026-12-04" }), festival({ slug: "b", startDate: "2026-12-18" }), festival({ slug: "c", startDate: "2027-01-09" })],
      "en",
    );
    expect(groups.map((g) => [g.label, g.items.map((f) => f.slug)])).toEqual([
      ["December 2026", ["a", "b"]],
      ["January 2027", ["c"]],
    ]);
  });
  it("groupFestivalsByMonth capitalizes ru month and drops the year suffix", () => {
    expect(groupFestivalsByMonth([festival({ startDate: "2026-12-04" })], "ru")[0].label).toBe("Декабрь 2026");
  });
  it("festivalMinBuyIn picks the cheapest event with a buy-in", () => {
    const f = festival({ events: [tEvent({ buyIn: 5300, currency: "EUR" }), tEvent({ buyIn: 1100, currency: "EUR" }), tEvent({})] });
    expect(festivalMinBuyIn(f)).toEqual({ amount: 1100, currency: "EUR" });
    expect(festivalMinBuyIn(festival({}))).toBeNull();
  });
  it("festivalDayProgress returns the current day out of total", () => {
    const f = festival({ startDate: "2026-11-25T00:00:00Z", endDate: "2026-12-05T00:00:00Z" });
    expect(festivalDayProgress(f, Date.parse("2026-11-30T12:00:00Z"))).toEqual({ day: 6, total: 11 });
    expect(festivalDayProgress(festival({}), Date.now())).toBeNull();
  });
});

describe("slugGradient", () => {
  it("is deterministic, slug-specific and uses brand tokens", () => {
    expect(slugGradient("ept-prague")).toBe(slugGradient("ept-prague"));
    expect(slugGradient("ept-prague")).toContain("var(--accent-brand)");
    expect(slugGradient("a")).not.toBe(slugGradient("b"));
  });
});

describe("postTitleAndExcerpt", () => {
  it("uses the first line as title and strips markdown", () => {
    expect(postTitleAndExcerpt("## **Как я сыграл AK**\n\nЧетыре стола до [денег](https://x.y).\nСтек 18 бб")).toEqual({
      title: "Как я сыграл AK",
      excerpt: "Четыре стола до денег. Стек 18 бб",
    });
  });
  it("handles empty text", () => {
    expect(postTitleAndExcerpt(null)).toEqual({ title: "", excerpt: "" });
  });
});

describe("format", () => {
  it("formatMoney compact", () => expect(formatMoney(3214800, "USD", "en", true)).toBe("$3.2M"));
  it("formatMoney full", () => expect(formatMoney(1342000, "USD", "en")).toBe("$1,342,000"));
  it("formatCount", () => expect(formatCount(2418, "en")).toBe("2,418"));
  it("formatDateRange same month en", () => expect(formatDateRange("2026-12-04", "2026-12-14", "en")).toBe("Dec 4–14"));
  it("formatDateRange same month ru", () => expect(formatDateRange("2026-12-04", "2026-12-14", "ru")).toBe("4–14 дек"));
  it("formatDateRange across months", () => expect(formatDateRange("2026-11-25", "2026-12-05", "en")).toBe("Nov 25 – Dec 5"));
});

describe("isNavActive", () => {
  it("home matches only the root", () => {
    expect(isNavActive("/", "/")).toBe(true);
    expect(isNavActive("/players", "/")).toBe(false);
  });
  it("sections match nested paths", () => expect(isNavActive("/players/vetrov", "/players")).toBe(true));
});

describe("relativeTime", () => {
  const now = Date.parse("2026-11-30T12:00:00Z");
  it("ru", () => {
    expect(relativeTime("2026-11-30T11:45:00Z", now, "ru")).toBe("15 мин");
    expect(relativeTime("2026-11-30T09:00:00Z", now, "ru")).toBe("3 ч");
    expect(relativeTime("2026-11-28T12:00:00Z", now, "ru")).toBe("2 д");
  });
  it("en", () => expect(relativeTime("2026-11-30T09:00:00Z", now, "en")).toBe("3h"));
});
```

- [ ] **Step 2: Запустить — должно упасть**

Run: `npm test`
Expected: FAIL — `Failed to resolve import "./derive"`.

- [ ] **Step 3: Реализация**

<!-- file: web/src/lib/derive.ts -->
```ts
import type { Festival, Player, PlayerResult, Stream } from "@/types/api";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const lang = (locale: string) => (locale === "ru" ? "ru-RU" : "en-US");
const ts = (d: string | null) => (d ? Date.parse(d) : NaN);

// ── players ──────────────────────────────────────────────
export function rankByEarnings(players: Player[]): Player[] {
  return [...players].sort((a, b) => (b.totalLive ?? -1) - (a.totalLive ?? -1));
}

// ── streams ──────────────────────────────────────────────
export function liveStreamsByViewers(streams: Stream[]): Stream[] {
  return streams.filter((s) => s.isLive).sort((a, b) => (b.viewerCount ?? 0) - (a.viewerCount ?? 0));
}

export function topLiveStream(streams: Stream[]): Stream | null {
  return liveStreamsByViewers(streams)[0] ?? null;
}

export function livePlayerSlugs(streams: Stream[]): Set<string> {
  return new Set(streams.filter((s) => s.isLive && s.player).map((s) => s.player!.slug));
}

export function streamUrl(stream: Stream): string {
  return stream.platform === "YOUTUBE"
    ? `https://www.youtube.com/channel/${stream.channelId}/live`
    : `https://twitch.tv/${stream.channelId}`;
}

// ── festivals / events ───────────────────────────────────
export function nextFestival(festivals: Festival[], now: number): Festival | null {
  return (
    festivals
      .filter((f) => ts(f.startDate) >= now)
      .sort((a, b) => ts(a.startDate) - ts(b.startDate))[0] ?? null
  );
}

export function countdownParts(target: string | Date, now: number) {
  const diff = Math.max(0, new Date(target).getTime() - now);
  return {
    days: Math.floor(diff / DAY),
    hours: Math.floor((diff % DAY) / HOUR),
    minutes: Math.floor((diff % HOUR) / MINUTE),
  };
}

export interface MonthGroup {
  key: string;
  label: string;
  items: Festival[];
}

export function groupFestivalsByMonth(festivals: Festival[], locale: string): MonthGroup[] {
  const groups = new Map<string, MonthGroup>();
  for (const f of festivals) {
    const d = f.startDate ? new Date(f.startDate) : null;
    const key = d ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}` : "tbd";
    if (!groups.has(key)) {
      let label = "—";
      if (d) {
        label = new Intl.DateTimeFormat(lang(locale), { month: "long", year: "numeric", timeZone: "UTC" })
          .format(d)
          .replace(/\s?г\.$/, "");
        label = label[0].toUpperCase() + label.slice(1);
      }
      groups.set(key, { key, label, items: [] });
    }
    groups.get(key)!.items.push(f);
  }
  return [...groups.values()].sort((a, b) => (a.key === "tbd" ? 1 : b.key === "tbd" ? -1 : a.key.localeCompare(b.key)));
}

export function festivalMinBuyIn(f: Festival): { amount: number; currency: string } | null {
  const priced = f.events.filter((e) => e.buyIn != null).sort((a, b) => a.buyIn! - b.buyIn!);
  return priced[0] ? { amount: priced[0].buyIn!, currency: priced[0].currency ?? "USD" } : null;
}

export function festivalDayProgress(f: Festival, now: number): { day: number; total: number } | null {
  const start = ts(f.startDate);
  const end = ts(f.endDate);
  if (Number.isNaN(start) || Number.isNaN(end) || now < start || now > end + DAY) return null;
  return { day: Math.floor((now - start) / DAY) + 1, total: Math.round((end - start) / DAY) + 1 };
}

export function slugGradient(slug: string): string {
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const angle = h % 360;
  const x = 20 + (h % 60);
  return (
    `radial-gradient(120% 90% at ${x}% 0%, color-mix(in srgb, var(--live) 45%, transparent), transparent 60%), ` +
    `linear-gradient(${angle}deg, color-mix(in srgb, var(--accent-brand) 70%, #0A0910), #0A0910)`
  );
}

// ── results ──────────────────────────────────────────────
export function earningsByYear(results: PlayerResult[]): { year: number; total: number }[] {
  const byYear = new Map<number, number>();
  for (const r of results) {
    if (!r.date) continue;
    const year = new Date(r.date).getUTCFullYear();
    byYear.set(year, (byYear.get(year) ?? 0) + (r.prize ?? 0));
  }
  return [...byYear.entries()].sort(([a], [b]) => a - b).map(([year, total]) => ({ year, total }));
}

export function finalTables(results: PlayerResult[]): number {
  return results.filter((r) => r.position != null && r.position >= 1 && r.position <= 9).length;
}

export function bestResult(results: PlayerResult[]): PlayerResult | null {
  return results.reduce<PlayerResult | null>((best, r) => ((r.prize ?? 0) > (best?.prize ?? 0) ? r : best), null);
}

// ── posts ────────────────────────────────────────────────
function stripMarkdown(line: string): string {
  return line
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s?/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/[*_`~]/g, "")
    .trim();
}

export function postTitleAndExcerpt(text: string | null): { title: string; excerpt: string } {
  const lines = (text ?? "").split("\n").map(stripMarkdown).filter(Boolean);
  return { title: lines[0] ?? "", excerpt: lines.slice(1).join(" ") };
}

// ── formatting ───────────────────────────────────────────
export function formatMoney(amount: number, currency = "USD", locale = "ru", compact = false): string {
  return new Intl.NumberFormat(lang(locale), {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 0,
  }).format(amount);
}

export function formatCount(n: number, locale = "ru"): string {
  return new Intl.NumberFormat(lang(locale)).format(n);
}

export function formatDateRange(start: string | null, end: string | null, locale: string): string {
  if (!start) return "";
  const s = new Date(start);
  const dayMonth = (d: Date) =>
    new Intl.DateTimeFormat(lang(locale), { day: "numeric", month: "short", timeZone: "UTC" }).format(d).replace(".", "");
  if (!end) return dayMonth(s);
  const e = new Date(end);
  if (s.getUTCMonth() === e.getUTCMonth() && s.getUTCFullYear() === e.getUTCFullYear()) {
    const month = new Intl.DateTimeFormat(lang(locale), { month: "short", timeZone: "UTC" }).format(s).replace(".", "");
    return locale === "ru"
      ? `${s.getUTCDate()}–${e.getUTCDate()} ${month}`
      : `${month} ${s.getUTCDate()}–${e.getUTCDate()}`;
  }
  return `${dayMonth(s)} – ${dayMonth(e)}`;
}

export function relativeTime(date: string, now: number, locale: string): string {
  const m = Math.max(0, Math.floor((now - Date.parse(date)) / MINUTE));
  const ru = locale === "ru";
  if (m < 60) return ru ? `${m} мин` : `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return ru ? `${h} ч` : `${h}h`;
  const d = Math.floor(h / 24);
  return ru ? `${d} д` : `${d}d`;
}

// ── navigation ───────────────────────────────────────────
export function isNavActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
```

<!-- file: web/src/lib/ui.ts -->
```ts
/** Page container: 1280px max, 16px / 56px side padding (Doop --spacing-gutter). */
export const PAGE = "mx-auto w-full max-w-[1280px] px-4 md:px-14";
```

- [ ] **Step 4: Тесты проходят**

Run: `npm test`
Expected: PASS, все тесты зелёные.

- [ ] **Step 5: Commit**

```bash
git add web/src/lib/derive.ts web/src/lib/derive.test.ts web/src/lib/ui.ts
git commit -m "feat(web): add derive helpers for redesign data"
```

---

### Task 2: i18n-ключи

**Files:**
- Modify: `web/messages/ru.json`, `web/messages/en.json`

- [ ] **Step 1: Мердж ключей скриптом** (сохраняет существующие ключи)

```bash
node -e '
const fs=require("fs");
const add={
 ru:{
  home:{monthPlayer:"Игрок месяца",nextEvent:"Ближайшее событие",noLive:"Сейчас эфиров нет",allStreams:"Все стримы →",topEarners:"Топ по призовым",subscriptions:"Мои подписки",calendar:"Календарь",all:"Все"},
  countdown:{days:"дн",hours:"ч",minutes:"мин"},
  feed:{read:"Читать",categories:{EVENTS:"События",EDUCATION:"Обучение",HIGHLIGHTS:"Хайлайты",OFFLINE:"Оффлайн",LIFE:"Жизнь",ANALYSIS:"Анализ"}},
  players:{count:"{count, plural, one {# профессионал} few {# профессионала} many {# профессионалов} other {# профессионала}}",search:"Поиск игрока",all:"Все",live:"В эфире",empty:"Игроки не найдены",back:"← Игроки",rank:"#{rank} в рейтинге",earnings:"Призовые в лайве",best:"Лучший результат",cashes:"Кэши",finals:"Финальные столы",results:"Результаты",showAll:"Показать все ({count})",byYear:"Призовые по годам",lastPost:"Последний пост",date:"Дата",tournament:"Турнир",place:"Место",prize:"Приз",notFound:"Игрок не найден",nowLive:"Сейчас в эфире",subscribe:"Подписаться",subscribed:"Вы подписаны"},
  events:{eyebrow:"Турниры и серии",ongoing:"Идёт сейчас",dayOf:"День {day} из {total}",buyIn:"Бай-ин",tournaments:"Турниров",dates:"Даты",empty:"Событий нет",watch:"Смотреть эфиры",seriesCount:"{count, plural, one {# серия} few {# серии} many {# серий} other {# серии}}",status:{UPCOMING:"Скоро",ONGOING:"Идёт",FINISHED:"Завершён"}},
  streams:{liveCount:"Сейчас в эфире · {count}",totalWatching:"Всего смотрят",watching:"смотрят",empty:"Сейчас никто не в эфире"}
 },
 en:{
  home:{monthPlayer:"Player of the month",nextEvent:"Next event",noLive:"No live streams right now",allStreams:"All streams →",topEarners:"Top earners",subscriptions:"My subscriptions",calendar:"Calendar",all:"All"},
  countdown:{days:"days",hours:"hrs",minutes:"min"},
  feed:{read:"Read",categories:{EVENTS:"Events",EDUCATION:"Education",HIGHLIGHTS:"Highlights",OFFLINE:"Offline",LIFE:"Life",ANALYSIS:"Analysis"}},
  players:{count:"{count, plural, one {# pro} other {# pros}}",search:"Search player",all:"All",live:"Live",empty:"No players found",back:"← Players",rank:"#{rank} in ranking",earnings:"Live earnings",best:"Best result",cashes:"Cashes",finals:"Final tables",results:"Results",showAll:"Show all ({count})",byYear:"Earnings by year",lastPost:"Latest post",date:"Date",tournament:"Tournament",place:"Place",prize:"Prize",notFound:"Player not found",nowLive:"Live now",subscribe:"Follow",subscribed:"Following"},
  events:{eyebrow:"Tournaments & series",ongoing:"Live now",dayOf:"Day {day} of {total}",buyIn:"Buy-in",tournaments:"Events",dates:"Dates",empty:"No events found",watch:"Watch streams",seriesCount:"{count, plural, one {# series} other {# series}}",status:{UPCOMING:"Upcoming",ONGOING:"Live",FINISHED:"Finished"}},
  streams:{liveCount:"Live now · {count}",totalWatching:"Watching now",watching:"watching",empty:"Nobody is live right now"}
 }
};
const merge=(t,s)=>{for(const k in s){if(typeof s[k]==="object"&&s[k]){t[k]=merge(t[k]&&typeof t[k]==="object"?t[k]:{},s[k])}else t[k]=s[k]}return t};
for(const l of ["ru","en"]){const p=`messages/${l}.json`;const j=JSON.parse(fs.readFileSync(p,"utf8"));fs.writeFileSync(p,JSON.stringify(merge(j,add[l]),null,2)+"\n")}
'
```

- [ ] **Step 2: Проверка**

Run: `node -e 'for(const l of ["ru","en"]){const j=require("./messages/"+l+".json");console.log(l,j.home.monthPlayer,j.feed.categories.EVENTS,j.events.status.ONGOING)}'`
Expected: `ru Игрок месяца События Идёт` / `en Player of the month Events Live`

- [ ] **Step 3: Commit**

```bash
git add web/messages/ru.json web/messages/en.json
git commit -m "feat(web): add i18n keys for redesign"
```

---

### Task 3: Токены, шрифты, тема, атмосфера

**Files:**
- Rewrite: `web/src/app/globals.css`
- Modify: `web/src/app/[locale]/layout.tsx`, `web/src/components/providers.tsx`

- [ ] **Step 1: globals.css**

<!-- file: web/src/app/globals.css -->
```css
@import "tailwindcss";
@import "tw-animate-css";
@import "shadcn/tailwind.css";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --font-sans: var(--font-onest);
  --font-display: var(--font-unbounded);
  --font-heading: var(--font-unbounded);
  --font-mono: ui-monospace, SFMono-Regular, Menlo, monospace;

  --color-ground: var(--ground);
  --color-surface: var(--surface);
  --color-surface-2: var(--surface-2);
  --color-ink: var(--ink);
  --color-line: var(--line);
  --color-brand: var(--accent-brand);
  --color-brand-foreground: var(--accent-brand-ink);
  --color-live: var(--live);
  --color-live-foreground: var(--live-ink);

  --color-sidebar-ring: var(--sidebar-ring);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar: var(--sidebar);
  --color-chart-5: var(--chart-5);
  --color-chart-4: var(--chart-4);
  --color-chart-3: var(--chart-3);
  --color-chart-2: var(--chart-2);
  --color-chart-1: var(--chart-1);
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-border: var(--border);
  --color-destructive: var(--destructive);
  --color-accent-foreground: var(--accent-foreground);
  --color-accent: var(--accent);
  --color-muted-foreground: var(--muted-foreground);
  --color-muted: var(--muted);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-secondary: var(--secondary);
  --color-primary-foreground: var(--primary-foreground);
  --color-primary: var(--primary);
  --color-popover-foreground: var(--popover-foreground);
  --color-popover: var(--popover);
  --color-card-foreground: var(--card-foreground);
  --color-card: var(--card);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);
}

/* Light — D2 daylight */
:root {
  --ground: #f6f6f4;
  --surface: #ffffff;
  --surface-2: #eeeeeb;
  --ink: #17171a;
  --muted-ink: #74747a;
  --line: #e4e4e0;
  --accent-brand: #e8247a;
  --accent-brand-ink: #ffffff;
  --live: #f2a20c;
  --live-ink: #1a1206;
  --aura-brand: 16%;
  --aura-live: 9%;
  --grain-opacity: 0.05;
  --grain-blend: multiply;

  --background: var(--ground);
  --foreground: var(--ink);
  --card: var(--surface);
  --card-foreground: var(--ink);
  --popover: var(--surface);
  --popover-foreground: var(--ink);
  --primary: var(--accent-brand);
  --primary-foreground: var(--accent-brand-ink);
  --secondary: var(--surface-2);
  --secondary-foreground: var(--ink);
  --muted: var(--surface-2);
  --muted-foreground: var(--muted-ink);
  --accent: var(--surface-2);
  --accent-foreground: var(--ink);
  --destructive: oklch(0.577 0.245 27.325);
  --border: color-mix(in srgb, var(--ink) 9%, transparent);
  --input: color-mix(in srgb, var(--ink) 12%, transparent);
  --ring: var(--accent-brand);
  --chart-1: var(--accent-brand);
  --chart-2: var(--live);
  --chart-3: oklch(0.439 0 0);
  --chart-4: oklch(0.371 0 0);
  --chart-5: oklch(0.269 0 0);
  --radius: 1rem;
  --sidebar: var(--surface);
  --sidebar-foreground: var(--ink);
  --sidebar-primary: var(--accent-brand);
  --sidebar-primary-foreground: var(--accent-brand-ink);
  --sidebar-accent: var(--surface-2);
  --sidebar-accent-foreground: var(--ink);
  --sidebar-border: var(--border);
  --sidebar-ring: var(--accent-brand);
}

/* Dark — D2 night (default theme) */
.dark {
  --ground: #0a0910;
  --surface: #14121c;
  --surface-2: #1e1a2a;
  --ink: #f4f1fa;
  --muted-ink: #8f89a3;
  --line: #2b2638;
  --accent-brand: #ff3d8b;
  --accent-brand-ink: #0a0910;
  --live: #ffb547;
  --live-ink: #0a0910;
  --aura-brand: 22%;
  --aura-live: 13%;
  --grain-opacity: 0.07;
  --grain-blend: overlay;
  --destructive: oklch(0.704 0.191 22.216);
}

@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  html {
    @apply font-sans;
  }
  body {
    @apply bg-background text-foreground;
  }
  h1,
  h2,
  h3 {
    font-family: var(--font-display);
    font-weight: 700;
    letter-spacing: -0.03em;
  }
}

@utility glass {
  background-color: rgb(12 12 16 / 0.45);
  -webkit-backdrop-filter: blur(14px);
  backdrop-filter: blur(14px);
  border: 1px solid rgb(255 255 255 / 0.14);
  color: #fff;
}

@utility eyebrow {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--muted-ink);
}

@utility num {
  font-family: var(--font-display);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}

@utility no-scrollbar {
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
}

/* Atmosphere: soft brand aura + film grain (Doop D2) */
.app-aura {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(600px 380px at 12% -4%, color-mix(in srgb, var(--accent-brand) var(--aura-brand), transparent), transparent 70%),
    radial-gradient(520px 340px at 92% 8%, color-mix(in srgb, var(--live) var(--aura-live), transparent), transparent 70%);
}

.app-grain {
  position: fixed;
  inset: 0;
  z-index: 100;
  pointer-events: none;
  opacity: var(--grain-opacity);
  mix-blend-mode: var(--grain-blend);
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}

.overflow-x-auto::-webkit-scrollbar {
  display: none;
}
```

- [ ] **Step 2: layout.tsx** — заменить шрифт и обвязку

<!-- file: web/src/app/[locale]/layout.tsx -->
```tsx
import type { Metadata } from "next";
import { Onest, Unbounded } from "next/font/google";
import "../globals.css";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";
import { MobileTabBar } from "@/components/mobile-tab-bar";

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600", "700"],
});

const unbounded = Unbounded({
  variable: "--font-unbounded",
  subsets: ["latin", "cyrillic"],
  weight: ["500", "600", "700"],
});

export const metadata: Metadata = {
  title: "PokerLife",
  description: "The world of professional poker",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "ru")) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html
      lang={locale}
      className={`${onest.variable} ${unbounded.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <div aria-hidden className="app-aura" />
        <div aria-hidden className="app-grain" />
        <Providers messages={messages} locale={locale}>
          <Header />
          <main className="flex-1 pb-24 md:pb-0">{children}</main>
          <MobileTabBar />
        </Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 3: providers.tsx** — тёмная тема по умолчанию

В `web/src/components/providers.tsx` заменить
`<ThemeProvider attribute="class" defaultTheme="system" enableSystem>`
на
`<ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>`.

- [ ] **Step 4: Commit** (сборка пока падает — `MobileTabBar` появится в Task 5; коммитим вместе с Task 5, переходим дальше без коммита)

---

### Task 4: UI-примитивы

**Files:** Create `web/src/components/ui/{tile,live-badge,glass-pill,chip,segmented-tabs,search-field,stat-tile,avatar,page-heading}.tsx`

- [ ] **Step 1: Файлы**

<!-- file: web/src/components/ui/tile.tsx -->
```tsx
import { cn } from "@/lib/utils";

/** Bento tile: surface, hairline border, inner top highlight. */
export function Tile({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-[22px] border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]",
        className,
      )}
      {...props}
    />
  );
}
```

<!-- file: web/src/components/ui/live-badge.tsx -->
```tsx
import { cn } from "@/lib/utils";

export function LiveBadge({ label = "LIVE", className }: { label?: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-live px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.12em] text-live-foreground shadow-[0_0_16px_color-mix(in_srgb,var(--live)_45%,transparent)]",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current motion-safe:animate-pulse" />
      {label}
    </span>
  );
}

export function LiveDot({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block size-2 rounded-full bg-live shadow-[0_0_10px_var(--live)]",
        className,
      )}
    />
  );
}
```

<!-- file: web/src/components/ui/glass-pill.tsx -->
```tsx
import { cn } from "@/lib/utils";

/** Frosted label used only on top of photos. */
export function GlassPill({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      className={cn("glass inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold", className)}
      {...props}
    />
  );
}
```

<!-- file: web/src/components/ui/chip.tsx -->
```tsx
import { cn } from "@/lib/utils";

export function Chip({ active, className, ...props }: React.ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={cn(
        "inline-flex h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors",
        active
          ? "border-ink bg-ink text-ground"
          : "border-line bg-surface text-muted-foreground hover:text-foreground",
        className,
      )}
      {...props}
    />
  );
}
```

<!-- file: web/src/components/ui/segmented-tabs.tsx -->
```tsx
"use client";

import { cn } from "@/lib/utils";

export interface SegmentedItem<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  className,
}: {
  items: SegmentedItem<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div role="tablist" className={cn("no-scrollbar flex gap-1 overflow-x-auto", className)}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
              active ? "bg-ink text-ground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px]",
                  active ? "bg-brand text-brand-foreground" : "bg-surface-2 text-muted-foreground",
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
```

<!-- file: web/src/components/ui/search-field.tsx -->
```tsx
"use client";

import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

export function SearchField({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <label
      className={cn(
        "flex h-11 items-center gap-2.5 rounded-full border border-ink/10 bg-surface px-4 text-sm text-muted-foreground transition-colors focus-within:border-brand/60",
        className,
      )}
    >
      <Search className="size-4 shrink-0" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full min-w-0 bg-transparent text-foreground placeholder:text-muted-foreground focus:outline-none"
      />
    </label>
  );
}
```

<!-- file: web/src/components/ui/stat-tile.tsx -->
```tsx
import { cn } from "@/lib/utils";
import { Tile } from "./tile";

export function StatTile({
  label,
  value,
  sub,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "accent";
  className?: string;
}) {
  return (
    <Tile className={cn("flex flex-col gap-1.5 px-4 py-3.5 md:px-5 md:py-4", className)}>
      <span className="eyebrow">{label}</span>
      <span className={cn("num truncate text-xl leading-tight md:text-[28px]", tone === "accent" && "text-brand")}>
        {value}
      </span>
      {sub && <span className="truncate text-xs text-muted-foreground">{sub}</span>}
    </Tile>
  );
}
```

<!-- file: web/src/components/ui/avatar.tsx -->
```tsx
import Image from "next/image";
import { cn } from "@/lib/utils";

export function Avatar({ src, name, className }: { src?: string | null; name: string; className?: string }) {
  const initials = name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();
  return (
    <span
      className={cn(
        "relative inline-grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-2 text-[11px] font-semibold text-muted-foreground",
        className,
      )}
    >
      {src ? <Image src={src} alt={name} fill sizes="64px" unoptimized className="object-cover" /> : initials}
    </span>
  );
}
```

<!-- file: web/src/components/ui/page-heading.tsx -->
```tsx
export function PageHeading({
  eyebrow,
  title,
  aside,
}: {
  eyebrow?: React.ReactNode;
  title: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pt-6 md:flex-row md:items-end md:justify-between md:pt-11">
      <div>
        {eyebrow && <p className="eyebrow flex items-center gap-2">{eyebrow}</p>}
        <h1 className="mt-2 text-[32px] leading-none md:mt-3 md:text-[52px]">{title}</h1>
      </div>
      {aside}
    </div>
  );
}
```

- [ ] **Step 2: Проверка типов**

Run: `npx tsc --noEmit -p . 2>&1 | grep -E "components/ui/(tile|live-badge|glass-pill|chip|segmented-tabs|search-field|stat-tile|avatar|page-heading)" || echo OK`
Expected: `OK`

---

### Task 5: Шапка, таб-бар, тема, вход

**Files:** Rewrite `web/src/components/{header,theme-toggle}.tsx`; Create `web/src/components/mobile-tab-bar.tsx`; Modify `web/src/components/auth-button.tsx`

- [ ] **Step 1: Файлы**

<!-- file: web/src/components/header.tsx -->
```tsx
"use client";

import { Spade } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { AuthButton } from "@/components/auth-button";
import { isNavActive } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

export const NAV_ITEMS = [
  { key: "home", href: "/" },
  { key: "players", href: "/players" },
  { key: "events", href: "/events" },
  { key: "streams", href: "/streams" },
] as const;

export function Header() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 border-b border-ink/8 bg-ground/70 backdrop-blur-xl backdrop-saturate-150">
      <div className={cn(PAGE, "flex h-14 items-center gap-8 md:h-[68px]")}>
        <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold tracking-[-0.03em] md:text-xl">
          <Spade className="size-5 fill-brand text-brand drop-shadow-[0_0_10px_color-mix(in_srgb,var(--accent-brand)_55%,transparent)]" />
          PokerLife
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ key, href }) => (
            <Link
              key={key}
              href={href}
              className={cn(
                "rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                isNavActive(pathname, href)
                  ? "bg-surface-2 font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(key)}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <LocaleSwitcher />
          <AuthButton />
        </div>
      </div>
    </header>
  );
}
```

<!-- file: web/src/components/mobile-tab-bar.tsx -->
```tsx
"use client";

import { CalendarDays, House, Radio, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { isNavActive } from "@/lib/derive";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "home", href: "/", icon: House },
  { key: "players", href: "/players", icon: Users },
  { key: "streams", href: "/streams", icon: Radio },
  { key: "events", href: "/events", icon: CalendarDays },
] as const;

export function MobileTabBar() {
  const t = useTranslations("nav");
  const pathname = usePathname();

  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 flex border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      {TABS.map(({ key, href, icon: Icon }) => (
        <Link
          key={key}
          href={href}
          className={cn(
            "flex flex-1 flex-col items-center gap-1 pb-2 pt-2.5 text-[10px] font-semibold",
            isNavActive(pathname, href) ? "text-brand" : "text-muted-foreground",
          )}
        >
          <Icon className="size-6" />
          {t(key)}
        </Link>
      ))}
    </nav>
  );
}
```

<!-- file: web/src/components/theme-toggle.tsx -->
```tsx
"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const t = useTranslations("theme");
  const next = resolvedTheme === "light" ? "dark" : "light";

  return (
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full text-muted-foreground"
      onClick={() => setTheme(next)}
      aria-label={t(next)}
    >
      <Sun className="size-4 dark:hidden" />
      <Moon className="hidden size-4 dark:block" />
    </Button>
  );
}
```

- [ ] **Step 2: auth-button.tsx** — кнопка входа-пилюля. Заменить

```tsx
    <Button size="sm" onClick={() => signIn("google")}>
```
на
```tsx
    <Button variant="outline" size="sm" className="h-9 rounded-full px-4" onClick={() => signIn("google")}>
```
и `<Button variant="ghost" size="sm" onClick={() => signOut()}>` на
`<Button variant="ghost" size="sm" className="rounded-full text-muted-foreground" onClick={() => signOut()}>`.

- [ ] **Step 3: Сборка проходит**

Run: `npx tsc --noEmit -p . && npm run lint`
Expected: без ошибок в изменённых файлах (старые страницы ещё на старых компонентах — допустимо, они компилируются).

- [ ] **Step 4: Commit**

```bash
git add web/src/app/globals.css "web/src/app/[locale]/layout.tsx" web/src/components/providers.tsx web/src/components/ui web/src/components/header.tsx web/src/components/mobile-tab-bar.tsx web/src/components/theme-toggle.tsx web/src/components/auth-button.tsx
git commit -m "feat(web): D2 tokens, fonts, atmosphere, header and mobile tab bar"
```

---

### Task 6: Сторис

**Files:** Modify `web/src/components/stories/stories-section.tsx`, `story-card.tsx`

- [ ] **Step 1: stories-section.tsx** — убрать рамки и заголовок, контейнер задаёт страница. В `StoriesSection` заменить блок `return ( <section ...> ... {/* Stories row */}` так, чтобы разметка стала:

```tsx
  return (
    <section className="pb-2 pt-5 md:pt-6">
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:gap-[18px] md:px-0">
        {stories.map((story, i) => (
          <StoryCard
            key={story.id}
            story={story}
            onClick={() => setViewerIndex(i)}
            isNew={now - new Date(story.date).getTime() < TWO_DAYS_MS}
          />
        ))}
      </div>
```
(блок `{viewerIndex !== null && ...}` и закрывающий `</section>` остаются). `StoriesSkeleton`:

```tsx
function StoriesSkeleton() {
  return (
    <section className="pb-2 pt-5 md:pt-6">
      <div className="no-scrollbar flex gap-3 overflow-x-auto md:gap-[18px]">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex shrink-0 flex-col items-center gap-2">
            <div className="size-[72px] animate-pulse rounded-full bg-surface-2" />
            <div className="h-2.5 w-12 animate-pulse rounded bg-surface-2" />
          </div>
        ))}
      </div>
    </section>
  );
}
```

- [ ] **Step 2: story-card.tsx** — кольцо акцентом. Заменить ветку `isNew ? (...) : (...)` и подпись:

```tsx
      <div
        className={
          isNew
            ? "rounded-full border-2 border-brand p-[3px] shadow-[0_0_18px_-4px_var(--accent-brand)]"
            : "rounded-full border-2 border-line p-[3px]"
        }
      >
        {circle}
      </div>
      <span className="w-[84px] truncate text-center text-xs text-muted-foreground">
        {displayName}
      </span>
```
и в `circle` заменить `bg-background` на `bg-surface-2`, кнопку — `className="flex shrink-0 cursor-pointer flex-col items-center gap-2 focus:outline-none"`.

- [ ] **Step 3: Commit**

```bash
git add web/src/components/stories
git commit -m "feat(web): restyle stories rail"
```

---

### Task 7: Лента — карточка поста, сетка, модалка

**Files:** Rewrite `web/src/components/feed/post-card.tsx`, `posts-feed.tsx`; Modify `post-modal.tsx`; Delete `category-colors.ts`, `feed-filters.tsx`

- [ ] **Step 1: post-card.tsx**

<!-- file: web/src/components/feed/post-card.tsx -->
```tsx
"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useSession, signIn } from "next-auth/react";
import { Heart, BellPlus, BellOff } from "lucide-react";
import type { Post } from "@/types/api";
import { useLike } from "@/hooks/use-like";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { Avatar } from "@/components/ui/avatar";
import { postTitleAndExcerpt, relativeTime } from "@/lib/derive";
import { cn } from "@/lib/utils";

const isVideoUrl = (url: string) => /\.(mp4|webm|ogg|mov)(\?|$)/i.test(url);

export function PostCard({ post, onExpand }: { post: Post; onExpand: () => void }) {
  const t = useTranslations("feed");
  const locale = useLocale();
  const { data: session } = useSession();
  const like = useLike(post.id);
  const { data: subscriptions } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();

  const sourceName = post.player
    ? (locale === "ru" && post.player.nameRu) || post.player.nameEn
    : post.mediaSource?.name ?? "PokerLife";
  const sourceAvatar = post.player?.photoUrl ?? post.mediaSource?.avatarUrl ?? null;
  const { title, excerpt } = postTitleAndExcerpt(post.text);
  const preview = post.mediaUrls[0] ?? null;
  const category = t(`categories.${post.category}` as "categories.EVENTS");

  const playerId = post.player?.id;
  const mediaId = post.mediaSource?.id;
  const sub = subscriptions?.find(
    (s) => (playerId && s.playerId === playerId) || (mediaId && s.mediaSourceId === mediaId),
  );

  const withAuth = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session) {
      signIn("google");
      return;
    }
    fn();
  };
  const toggleSub = withAuth(() => {
    if (sub) unsubscribe.mutate(sub.id);
    else if (playerId) subscribe.mutate({ playerId });
    else if (mediaId) subscribe.mutate({ mediaSourceId: mediaId });
  });
  const toggleLike = withAuth(() => like.mutate());

  return (
    <article
      onClick={onExpand}
      className="group cursor-pointer overflow-hidden rounded-[22px] border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_20px_40px_-24px_rgb(0_0_0/0.35)] transition-transform motion-safe:hover:-translate-y-[3px]"
    >
      {preview && (
        <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
          {isVideoUrl(preview) ? (
            <video src={preview} muted playsInline preload="metadata" className="size-full object-cover" />
          ) : (
            <Image
              src={preview}
              alt={title || sourceName}
              fill
              sizes="(min-width: 1024px) 400px, 100vw"
              unoptimized
              className="object-cover"
            />
          )}
          <span className="glass absolute left-3.5 top-3.5 rounded-full px-2.5 py-1 text-[11px] font-semibold">
            {category}
          </span>
        </div>
      )}

      <div className="p-5">
        <header className="flex items-center gap-2.5 text-[13px]">
          <Avatar src={sourceAvatar} name={sourceName} className="size-[30px]" />
          <b className="truncate font-semibold">{sourceName}</b>
          <span className="shrink-0 text-xs text-muted-foreground">
            {relativeTime(post.createdAt, Date.now(), locale)}
          </span>
          {(playerId || mediaId) && (
            <button
              type="button"
              onClick={toggleSub}
              title={sub ? t("unsubscribe") : t("subscribe")}
              className="cursor-pointer text-muted-foreground transition-colors hover:text-brand"
            >
              {sub ? <BellOff className="size-3.5 text-brand" /> : <BellPlus className="size-3.5" />}
            </button>
          )}
          {!preview && (
            <span className="ml-auto shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
              {category}
            </span>
          )}
        </header>

        {title && <h3 className="mt-3 line-clamp-2 text-[19px] leading-tight">{title}</h3>}
        {excerpt && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{excerpt}</p>}

        <footer className="mt-4 flex items-center gap-4 border-t border-ink/8 pt-3.5 text-[13px] text-muted-foreground">
          <button
            type="button"
            onClick={toggleLike}
            aria-label={t("like")}
            className="flex cursor-pointer items-center gap-1.5 transition-colors hover:text-brand"
          >
            <Heart className={cn("size-4", post.likedByMe && "fill-brand text-brand")} />
            {post.likeCount > 0 && post.likeCount}
          </button>
          <span className="ml-auto font-semibold text-brand">{t("read")}</span>
        </footer>
      </div>
    </article>
  );
}
```

- [ ] **Step 2: posts-feed.tsx**

<!-- file: web/src/components/feed/posts-feed.tsx -->
```tsx
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { Star } from "lucide-react";
import { usePosts } from "@/hooks/use-posts";
import { Chip } from "@/components/ui/chip";
import { PostCard } from "./post-card";
import { PostModal } from "./post-modal";

const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;

export function PostsFeed() {
  const t = useTranslations("feed");
  const { data: session } = useSession();
  const [category, setCategory] = useState<string | undefined>();
  const [favorites, setFavorites] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);

  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = usePosts({
    category,
    favorites,
  });
  const posts = data?.pages.flat() ?? [];

  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const pick = (cat?: string, fav = false) => {
    setCategory(cat);
    setFavorites(fav);
    setSelected(null);
  };

  const step = useCallback(
    (delta: number) =>
      setSelected((cur) => {
        if (cur === null) return null;
        const next = cur + delta;
        if (next < 0 || next >= posts.length) return cur;
        if (hasNextPage && !isFetchingNextPage && next >= posts.length - 5) fetchNextPage();
        return next;
      }),
    [posts.length, hasNextPage, isFetchingNextPage, fetchNextPage],
  );

  return (
    <section>
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <h2 className="text-2xl md:text-[26px]">{t("title")}</h2>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
          <Chip active={!favorites && !category} onClick={() => pick()}>
            {t("all")}
          </Chip>
          {session && (
            <Chip active={favorites} onClick={() => pick(undefined, !favorites)}>
              <Star className="size-3.5" />
              {t("favorites")}
            </Chip>
          )}
          {CATEGORIES.map((c) => (
            <Chip key={c} active={!favorites && category === c} onClick={() => pick(category === c ? undefined : c)}>
              {t(`categories.${c}` as "categories.EVENTS")}
            </Chip>
          ))}
        </div>
      </div>

      {isLoading ? (
        <FeedSkeleton />
      ) : isError ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("error")}</p>
      ) : posts.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {posts.map((post, i) => (
            <PostCard key={post.id} post={post} onExpand={() => setSelected(i)} />
          ))}
        </div>
      )}

      <div ref={sentinel} className="h-px" />
      {isFetchingNextPage && <FeedSkeleton count={2} />}

      {selected !== null && posts[selected] && (
        <PostModal
          post={posts[selected]}
          onClose={() => setSelected(null)}
          onPrev={selected > 0 ? () => step(-1) : undefined}
          onNext={selected < posts.length - 1 ? () => step(1) : undefined}
        />
      )}
    </section>
  );
}

function FeedSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="mt-4 grid gap-4 sm:grid-cols-2">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-[22px] border border-ink/9 bg-surface">
          <div className="aspect-[16/10] animate-pulse bg-surface-2" />
          <div className="space-y-2.5 p-5">
            <div className="h-3 w-32 animate-pulse rounded bg-surface-2" />
            <div className="h-5 w-4/5 animate-pulse rounded bg-surface-2" />
            <div className="h-3 w-full animate-pulse rounded bg-surface-2" />
          </div>
        </div>
      ))}
    </div>
  );
}
```

- [ ] **Step 3: post-modal.tsx** — убрать цветные категории

1. Удалить строку `import { CATEGORY_COLORS } from "./category-colors";`
2. Удалить строку `  const badge = CATEGORY_COLORS[post.category] ?? { bg: "#161a1f", color: "#94a3b8" };`
3. Заменить
```tsx
            className="shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold"
            style={{ background: badge.bg, color: badge.color }}
```
на
```tsx
            className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-semibold text-muted-foreground"
```

- [ ] **Step 4: Удалить мёртвые файлы**

```bash
grep -rn "feed-filters\|category-colors" src || git rm src/components/feed/category-colors.ts src/components/feed/feed-filters.tsx
```
Expected: grep ничего не находит, файлы удалены.

- [ ] **Step 5: Типы**

Run: `npx tsc --noEmit -p .`
Expected: без ошибок.

- [ ] **Step 6: Commit**

```bash
git add -A web/src/components/feed
git commit -m "feat(web): bento post cards in a 2-column feed with infinite scroll"
```

---

### Task 8: Стримы — `LiveTile` и страница

**Files:** Create `web/src/components/streams/live-tile.tsx`; Rewrite `web/src/app/[locale]/streams/page.tsx`

- [ ] **Step 1: live-tile.tsx**

<!-- file: web/src/components/streams/live-tile.tsx -->
```tsx
"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Stream } from "@/types/api";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { Avatar } from "@/components/ui/avatar";
import { formatCount, slugGradient, streamUrl } from "@/lib/derive";
import { cn } from "@/lib/utils";

const PLATFORM: Record<Stream["platform"], string> = { TWITCH: "Twitch", YOUTUBE: "YouTube" };

export function LiveTile({
  stream,
  size = "md",
  className,
}: {
  stream: Stream;
  size?: "md" | "lg";
  className?: string;
}) {
  const t = useTranslations("streams");
  const locale = useLocale();
  const lg = size === "lg";
  const name = stream.player
    ? (locale === "ru" && stream.player.nameRu) || stream.player.nameEn
    : stream.channelName;

  return (
    <a
      href={streamUrl(stream)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group relative block min-h-[200px] overflow-hidden rounded-[22px] border border-ink/9 bg-surface text-white transition duration-300 motion-safe:hover:-translate-y-[3px] hover:shadow-[0_0_0_1px_color-mix(in_srgb,var(--accent-brand)_50%,transparent),0_20px_50px_-20px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]",
        className,
      )}
    >
      {stream.thumbnailUrl ? (
        <Image
          src={stream.thumbnailUrl}
          alt={stream.title ?? name}
          fill
          sizes={lg ? "(min-width: 1024px) 800px, 100vw" : "(min-width: 1024px) 400px, 50vw"}
          unoptimized
          className="object-cover"
        />
      ) : (
        <div className="absolute inset-0" style={{ background: slugGradient(stream.channelId) }} />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(10_9_16/0.35),transparent_30%,transparent_45%,rgb(10_9_16/0.9))]" />

      <div className={cn("absolute inset-x-3.5 top-3.5 flex items-center gap-1.5", lg && "md:inset-x-5 md:top-5")}>
        <LiveBadge />
        {stream.viewerCount != null && (
          <GlassPill className="px-2.5 py-1 text-[11px]">
            {formatCount(stream.viewerCount, locale)}
            {lg && <span className="hidden sm:inline"> {t("watching")}</span>}
          </GlassPill>
        )}
        <GlassPill className="ml-auto hidden px-2.5 py-1 text-[11px] sm:inline-flex">{PLATFORM[stream.platform]}</GlassPill>
      </div>

      {lg && (
        <span className="glass absolute left-1/2 top-1/2 hidden size-[72px] -translate-x-1/2 -translate-y-[60%] place-items-center rounded-full shadow-[0_0_40px_color-mix(in_srgb,var(--accent-brand)_40%,transparent)] md:grid">
          <Play className="size-6 fill-white" />
        </span>
      )}

      <div className={cn("absolute inset-x-4 bottom-3.5", lg && "md:inset-x-6 md:bottom-6")}>
        <h3
          className={cn(
            "mb-2.5 line-clamp-2 text-sm leading-tight md:text-base",
            lg && "text-xl md:max-w-[600px] md:text-[34px] md:leading-[1.08]",
          )}
        >
          {stream.title ?? stream.channelName}
        </h3>
        <div className="flex items-center gap-2 text-xs text-white/80">
          <Avatar src={stream.player?.photoUrl} name={name} className={lg ? "size-7" : "size-5"} />
          <span className="truncate">{name}</span>
        </div>
      </div>
    </a>
  );
}
```

- [ ] **Step 2: streams/page.tsx**

<!-- file: web/src/app/[locale]/streams/page.tsx -->
```tsx
"use client";

import { useLocale, useTranslations } from "next-intl";
import { useStreams } from "@/hooks/use-streams";
import { LiveTile } from "@/components/streams/live-tile";
import { PageHeading } from "@/components/ui/page-heading";
import { LiveDot } from "@/components/ui/live-badge";
import { Tile } from "@/components/ui/tile";
import { formatCount, liveStreamsByViewers } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

const GRID = "grid grid-cols-2 auto-rows-[220px] gap-2.5 md:gap-4 lg:grid-cols-3 lg:auto-rows-[250px]";

export default function StreamsPage() {
  const t = useTranslations("streams");
  const locale = useLocale();
  const { data, isLoading } = useStreams();
  const live = liveStreamsByViewers(data ?? []);
  const watching = live.reduce((sum, s) => sum + (s.viewerCount ?? 0), 0);

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={
          <>
            <LiveDot />
            {t("liveCount", { count: live.length })}
          </>
        }
        title={t("title")}
        aside={
          watching > 0 && (
            <span className="text-sm text-muted-foreground">
              {t("totalWatching")} <b className="num text-base text-foreground">{formatCount(watching, locale)}</b>
            </span>
          )
        }
      />

      <div className="mt-7">
        {isLoading ? (
          <div className={GRID}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className={cn("animate-pulse rounded-[22px] bg-surface-2", i === 0 && "col-span-2 lg:row-span-2")}
              />
            ))}
          </div>
        ) : live.length === 0 ? (
          <Tile className="px-6 py-16 text-center text-muted-foreground">{t("empty")}</Tile>
        ) : (
          <div className={GRID}>
            {live.map((stream, i) => (
              <LiveTile
                key={stream.id}
                stream={stream}
                size={i === 0 ? "lg" : "md"}
                className={i === 0 ? "col-span-2 lg:row-span-2" : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 3: Типы**

Run: `npx tsc --noEmit -p .`
Expected: без ошибок.

- [ ] **Step 4: Commit**

```bash
git add web/src/components/streams "web/src/app/[locale]/streams/page.tsx"
git commit -m "feat(web): live-only streams page with bento live tiles"
```

---

### Task 9: Главная — bento, сайдбар

**Files:** Create `web/src/components/events/{countdown,event-row}.tsx`, `web/src/components/players/player-row.tsx`, `web/src/components/home/{month-player-tile,next-event-tile,home-bento,home-sidebar}.tsx`; Rewrite `web/src/app/[locale]/page.tsx`

- [ ] **Step 1: Файлы**

<!-- file: web/src/components/events/countdown.tsx -->
```tsx
"use client";

import { Fragment, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { countdownParts } from "@/lib/derive";
import { cn } from "@/lib/utils";

export function Countdown({ target, className }: { target: string; className?: string }) {
  const t = useTranslations("countdown");
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Rendered only on the client to avoid hydration mismatch.
  if (now === null) return <div className={cn("h-[52px]", className)} />;

  const { days, hours, minutes } = countdownParts(target, now);
  const parts: [number, string][] = [
    [days, t("days")],
    [hours, t("hours")],
    [minutes, t("minutes")],
  ];

  return (
    <div className={cn("flex items-end gap-2.5 md:gap-3.5", className)}>
      {parts.map(([value, label], i) => (
        <Fragment key={label}>
          {i > 0 && <span className="num pb-4 text-2xl text-muted-foreground/50">:</span>}
          <div>
            <div className="num text-[26px] leading-none md:text-[34px]">{String(value).padStart(2, "0")}</div>
            <div className="mt-1 text-[11px] text-muted-foreground">{label}</div>
          </div>
        </Fragment>
      ))}
    </div>
  );
}
```

<!-- file: web/src/components/events/event-row.tsx -->
```tsx
import type { Festival } from "@/types/api";

export function EventRow({ festival, locale }: { festival: Festival; locale: string }) {
  const name = (locale === "ru" && festival.nameRu) || festival.nameEn;
  const date = festival.startDate ? new Date(festival.startDate) : null;
  const month = date
    ? new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { month: "short", timeZone: "UTC" })
        .format(date)
        .replace(".", "")
        .toUpperCase()
    : "—";

  return (
    <div className="flex items-center gap-3">
      <div className="flex h-[50px] w-[46px] shrink-0 flex-col items-center justify-center rounded-xl bg-surface-2 leading-none">
        <b className="num text-[17px]">{date ? String(date.getUTCDate()).padStart(2, "0") : "—"}</b>
        <span className="mt-1 text-[10px] text-muted-foreground">{month}</span>
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-semibold">{name}</div>
        {festival.location && <div className="truncate text-[13px] text-muted-foreground">{festival.location}</div>}
      </div>
    </div>
  );
}
```

<!-- file: web/src/components/players/player-row.tsx -->
```tsx
import { Link } from "@/i18n/navigation";
import { Avatar } from "@/components/ui/avatar";
import { LiveDot } from "@/components/ui/live-badge";

export function PlayerRow({
  slug,
  name,
  meta,
  photoUrl,
  live = false,
}: {
  slug: string;
  name: string;
  meta?: string;
  photoUrl?: string | null;
  live?: boolean;
}) {
  return (
    <Link href={`/players/${slug}`} className="flex items-center gap-2.5 transition-opacity hover:opacity-80">
      <Avatar src={photoUrl} name={name} className="size-[34px]" />
      <div className="min-w-0 leading-tight">
        <div className="truncate text-sm font-semibold">{name}</div>
        {meta && <div className="truncate text-xs text-muted-foreground">{meta}</div>}
      </div>
      {live && <LiveDot className="ml-auto" />}
    </Link>
  );
}
```

<!-- file: web/src/components/home/month-player-tile.tsx -->
```tsx
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Player } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { formatMoney } from "@/lib/derive";

export function MonthPlayerTile({ player, locale, label }: { player: Player; locale: string; label: string }) {
  const name = (locale === "ru" && player.nameRu) || player.nameEn;
  return (
    <Link href={`/players/${player.slug}`} className="block h-full">
      <Tile className="flex h-full flex-col p-3.5 transition-transform motion-safe:hover:-translate-y-[3px] lg:grid lg:grid-cols-[132px_1fr] lg:p-0">
        {player.photoUrl && (
          <div className="relative hidden lg:block">
            <Image src={player.photoUrl} alt={name} fill sizes="132px" unoptimized className="object-cover" />
          </div>
        )}
        <div className="flex h-full flex-col lg:px-5 lg:py-5">
          <span className="eyebrow text-[10px] lg:text-[11px]">{label}</span>
          <h3 className="mt-2 line-clamp-2 text-[13px] leading-tight lg:text-xl">{name}</h3>
          {player.totalLive != null && (
            <div className="num mt-auto text-2xl text-brand lg:text-[30px]">
              {formatMoney(player.totalLive, "USD", locale, true)}
            </div>
          )}
        </div>
      </Tile>
    </Link>
  );
}
```

<!-- file: web/src/components/home/next-event-tile.tsx -->
```tsx
import type { Festival } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { Countdown } from "@/components/events/countdown";

export function NextEventTile({ festival, locale, label }: { festival: Festival; locale: string; label: string }) {
  const name = (locale === "ru" && festival.nameRu) || festival.nameEn;
  return (
    <Tile className="flex h-full flex-col bg-[radial-gradient(220px_140px_at_100%_0%,color-mix(in_srgb,var(--live)_22%,transparent),transparent_70%),var(--surface)] p-3.5 lg:p-5">
      <span className="eyebrow text-[10px] lg:text-[11px]">{label}</span>
      <h3 className="mt-2 line-clamp-2 text-[13px] leading-tight lg:text-xl">{name}</h3>
      {festival.startDate && <Countdown target={festival.startDate} className="mt-auto" />}
    </Tile>
  );
}
```

<!-- file: web/src/components/home/home-bento.tsx -->
```tsx
"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useStreams } from "@/hooks/use-streams";
import { usePlayers } from "@/hooks/use-players";
import { useFestivals } from "@/hooks/use-festivals";
import { LiveTile } from "@/components/streams/live-tile";
import { Tile } from "@/components/ui/tile";
import { MonthPlayerTile } from "./month-player-tile";
import { NextEventTile } from "./next-event-tile";
import { nextFestival, rankByEarnings, topLiveStream } from "@/lib/derive";

export function HomeBento() {
  const t = useTranslations("home");
  const locale = useLocale();
  const { data: streams, isLoading } = useStreams();
  const { data: players } = usePlayers();
  const { data: festivals } = useFestivals("UPCOMING");

  const live = topLiveStream(streams ?? []);
  const leader = rankByEarnings(players ?? [])[0];
  const next = nextFestival(festivals ?? [], Date.now());

  return (
    <section className="mt-4 grid gap-3 md:gap-4 lg:grid-cols-12">
      <div className="h-[236px] md:h-[452px] lg:col-span-8">
        {isLoading ? (
          <div className="h-full animate-pulse rounded-[22px] bg-surface-2" />
        ) : live ? (
          <LiveTile stream={live} size="lg" className="h-full" />
        ) : (
          <Tile className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <p className="text-muted-foreground">{t("noLive")}</p>
            <Link href="/streams" className="text-sm font-semibold text-brand">
              {t("allStreams")}
            </Link>
          </Tile>
        )}
      </div>
      <div className="grid h-[128px] grid-cols-2 gap-3 md:gap-4 lg:col-span-4 lg:h-[452px] lg:grid-cols-1 lg:grid-rows-2">
        {leader ? <MonthPlayerTile player={leader} locale={locale} label={t("monthPlayer")} /> : <div />}
        {next ? <NextEventTile festival={next} locale={locale} label={t("nextEvent")} /> : <div />}
      </div>
    </section>
  );
}
```

<!-- file: web/src/components/home/home-sidebar.tsx -->
```tsx
"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSubscriptions } from "@/hooks/use-subscription";
import { usePlayers } from "@/hooks/use-players";
import { useFestivals } from "@/hooks/use-festivals";
import { useStreams } from "@/hooks/use-streams";
import { Tile } from "@/components/ui/tile";
import { PlayerRow } from "@/components/players/player-row";
import { EventRow } from "@/components/events/event-row";
import { formatMoney, livePlayerSlugs, rankByEarnings } from "@/lib/derive";

export function HomeSidebar() {
  const t = useTranslations("home");
  const tp = useTranslations("players");
  const locale = useLocale();
  const { data: subs } = useSubscriptions();
  const { data: players } = usePlayers();
  const { data: festivals } = useFestivals("UPCOMING");
  const { data: streams } = useStreams();

  const live = livePlayerSlugs(streams ?? []);
  const top = rankByEarnings(players ?? []).slice(0, 3);
  const upcoming = [...(festivals ?? [])]
    .filter((f) => f.startDate)
    .sort((a, b) => Date.parse(a.startDate!) - Date.parse(b.startDate!))
    .slice(0, 3);
  const followed = (subs ?? []).filter((s) => s.player).slice(0, 5);
  const byName = (p: { nameEn: string; nameRu: string | null }) => (locale === "ru" && p.nameRu) || p.nameEn;

  return (
    <>
      {followed.length > 0 && (
        <Tile className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <span className="eyebrow">{t("subscriptions")}</span>
          </div>
          <div className="flex flex-col gap-3.5">
            {followed.map(({ id, player }) => (
              <PlayerRow
                key={id}
                slug={player!.slug}
                name={byName(player!)}
                photoUrl={player!.photoUrl}
                live={live.has(player!.slug)}
                meta={live.has(player!.slug) ? tp("nowLive") : undefined}
              />
            ))}
          </div>
        </Tile>
      )}

      {top.length > 0 && (
        <Tile className="p-5">
          <span className="eyebrow">{t("topEarners")}</span>
          <div className="mt-4 flex flex-col gap-3 text-sm">
            {top.map((p, i) => (
              <Link key={p.id} href={`/players/${p.slug}`} className="flex items-center gap-3 hover:opacity-80">
                <span className={i === 0 ? "num w-6 text-base text-brand" : "num w-6 text-base text-muted-foreground"}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="truncate font-semibold">{byName(p)}</span>
                {p.totalLive != null && (
                  <span className="num ml-auto text-sm">{formatMoney(p.totalLive, "USD", locale, true)}</span>
                )}
              </Link>
            ))}
          </div>
        </Tile>
      )}

      {upcoming.length > 0 && (
        <Tile className="p-5">
          <div className="flex items-center justify-between">
            <span className="eyebrow">{t("calendar")}</span>
            <Link href="/events" className="text-xs font-semibold text-brand">
              {t("all")}
            </Link>
          </div>
          <div className="mt-4 flex flex-col gap-3.5">
            {upcoming.map((f) => (
              <EventRow key={f.id} festival={f} locale={locale} />
            ))}
          </div>
        </Tile>
      )}
    </>
  );
}
```

<!-- file: web/src/app/[locale]/page.tsx -->
```tsx
import { StoriesSection } from "@/components/stories/stories-section";
import { HomeBento } from "@/components/home/home-bento";
import { HomeSidebar } from "@/components/home/home-sidebar";
import { PostsFeed } from "@/components/feed/posts-feed";
import { ErrorBoundary } from "@/components/error-boundary";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

export default function HomePage() {
  return (
    <div className={cn(PAGE, "pb-16")}>
      <ErrorBoundary>
        <StoriesSection />
      </ErrorBoundary>
      <ErrorBoundary>
        <HomeBento />
      </ErrorBoundary>
      <div className="mt-8 grid gap-4 lg:grid-cols-12 lg:items-start">
        <div id="feed" className="lg:col-span-8">
          <ErrorBoundary>
            <PostsFeed />
          </ErrorBoundary>
        </div>
        <aside className="hidden flex-col gap-4 lg:sticky lg:top-24 lg:col-span-4 lg:flex lg:pt-[58px]">
          <ErrorBoundary>
            <HomeSidebar />
          </ErrorBoundary>
        </aside>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Удалить старые компоненты главной**

```bash
git rm src/components/hero-section.tsx src/components/featured-player-card.tsx src/components/scroll-to-feed-button.tsx src/components/streams-carousel.tsx src/components/stream-card.tsx
grep -rn "hero-section\|featured-player-card\|scroll-to-feed\|streams-carousel\|stream-card" src || echo CLEAN
```
Expected: `CLEAN`.

- [ ] **Step 3: Типы**

Run: `npx tsc --noEmit -p .`
Expected: без ошибок.

- [ ] **Step 4: Commit**

```bash
git add -A web/src
git commit -m "feat(web): home bento with live tile, player of the month, countdown and sidebar"
```

---

### Task 10: Игроки — `PlayerTile`, `SubscribeButton`, страница

**Files:** Create `web/src/components/players/{player-tile,subscribe-button}.tsx`; Rewrite `web/src/app/[locale]/players/page.tsx`; Delete `web/src/components/player-card.tsx`

- [ ] **Step 1: Файлы**

<!-- file: web/src/components/players/subscribe-button.tsx -->
```tsx
"use client";

import { useSession, signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useSubscriptions, useToggleSubscription } from "@/hooks/use-subscription";
import { cn } from "@/lib/utils";

export function SubscribeButton({
  playerId,
  variant = "outline",
  className,
}: {
  playerId: string;
  variant?: "outline" | "solid";
  className?: string;
}) {
  const t = useTranslations("players");
  const { data: session } = useSession();
  const { data: subs } = useSubscriptions();
  const { subscribe, unsubscribe } = useToggleSubscription();
  const sub = subs?.find((s) => s.playerId === playerId);

  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      signIn("google");
      return;
    }
    if (sub) unsubscribe.mutate(sub.id);
    else subscribe.mutate({ playerId });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full font-semibold transition-colors",
        sub
          ? "bg-brand/15 text-brand"
          : variant === "solid"
            ? "bg-brand text-brand-foreground hover:opacity-90"
            : "border border-ink/14 hover:border-ink/30",
        variant === "solid" ? "h-11 px-5 text-sm" : "h-8 px-3 text-xs",
        className,
      )}
    >
      {sub ? t("subscribed") : t("subscribe")}
    </button>
  );
}
```

<!-- file: web/src/components/players/player-tile.tsx -->
```tsx
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import type { Player } from "@/types/api";
import { GlassPill } from "@/components/ui/glass-pill";
import { formatMoney } from "@/lib/derive";
import { SubscribeButton } from "./subscribe-button";

export function PlayerTile({
  player,
  rank,
  live,
  locale,
  liveLabel,
}: {
  player: Player;
  rank: number;
  live: boolean;
  locale: string;
  liveLabel: string;
}) {
  const name = (locale === "ru" && player.nameRu) || player.nameEn;
  return (
    <Link
      href={`/players/${player.slug}`}
      className="group block overflow-hidden rounded-[22px] border border-ink/9 bg-surface shadow-[inset_0_1px_0_rgb(255_255_255/0.06)] transition-transform motion-safe:hover:-translate-y-[3px]"
    >
      <div className="relative aspect-square overflow-hidden bg-surface-2">
        {player.photoUrl ? (
          <Image src={player.photoUrl} alt={name} fill sizes="(min-width: 1024px) 300px, 50vw" unoptimized className="object-cover" />
        ) : (
          <div className="num absolute inset-0 grid place-items-center text-5xl text-muted-foreground">{name[0]}</div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-surface to-transparent" />
        <GlassPill className="num absolute left-3 top-3 px-2.5 py-1 text-xs">#{rank}</GlassPill>
        {live && (
          <span className="absolute right-3 top-3 rounded-full bg-live px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-live-foreground">
            {liveLabel}
          </span>
        )}
      </div>
      <div className="relative -mt-4 px-3.5 pb-3.5 md:px-4 md:pb-4">
        <span className="eyebrow block truncate">
          {player.flagEmoji} {player.country}
        </span>
        <h3 className="mb-3 mt-1 truncate text-sm md:text-[17px]">{name}</h3>
        <div className="flex items-center justify-between gap-2">
          <b className="num text-[17px] text-brand md:text-xl">
            {player.totalLive != null ? formatMoney(player.totalLive, "USD", locale, true) : "—"}
          </b>
          <SubscribeButton playerId={player.id} className="hidden md:inline-flex" />
        </div>
      </div>
    </Link>
  );
}
```

<!-- file: web/src/app/[locale]/players/page.tsx -->
```tsx
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePlayers } from "@/hooks/use-players";
import { useStreams } from "@/hooks/use-streams";
import { PlayerTile } from "@/components/players/player-tile";
import { PageHeading } from "@/components/ui/page-heading";
import { SearchField } from "@/components/ui/search-field";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { livePlayerSlugs, rankByEarnings } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "all" | "live";

export default function PlayersPage() {
  const t = useTranslations("players");
  const locale = useLocale();
  const { data: players, isLoading } = usePlayers();
  const { data: streams } = useStreams();
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("all");

  const ranked = useMemo(() => rankByEarnings(players ?? []), [players]);
  const live = useMemo(() => livePlayerSlugs(streams ?? []), [streams]);
  const query = search.trim().toLowerCase();
  const visible = ranked.filter((p) => {
    if (tab === "live" && !live.has(p.slug)) return false;
    if (!query) return true;
    return [p.nameEn, p.nameRu ?? ""].some((n) => n.toLowerCase().includes(query));
  });

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={t("count", { count: ranked.length })}
        title={t("title")}
        aside={<SearchField value={search} onChange={setSearch} placeholder={t("search")} className="md:w-[320px]" />}
      />

      <SegmentedTabs
        className="mt-5 md:mt-6"
        value={tab}
        onChange={setTab}
        items={[
          { value: "all", label: t("all"), count: ranked.length },
          { value: "live", label: t("live"), count: live.size },
        ]}
      />

      <div className="mt-4 grid grid-cols-2 gap-2.5 md:mt-5 md:gap-4 lg:grid-cols-4">
        {isLoading
          ? Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-[22px] bg-surface-2" />
            ))
          : visible.map((p) => (
              <PlayerTile
                key={p.id}
                player={p}
                rank={ranked.indexOf(p) + 1}
                live={live.has(p.slug)}
                locale={locale}
                liveLabel={t("live")}
              />
            ))}
      </div>

      {!isLoading && visible.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Удалить старую карточку**

```bash
git rm src/components/player-card.tsx && (grep -rn "player-card" src || echo CLEAN)
```
Expected: `CLEAN`.

- [ ] **Step 3: Типы + commit**

```bash
npx tsc --noEmit -p . && git add -A web/src && git commit -m "feat(web): players grid with ranked photo tiles and live filter"
```

---

### Task 11: Профиль игрока

**Files:** Create `web/src/components/players/{result-row,earnings-chart}.tsx`; Rewrite `web/src/app/[locale]/players/[slug]/page.tsx`

- [ ] **Step 1: Файлы**

<!-- file: web/src/components/players/result-row.tsx -->
```tsx
import type { PlayerResult } from "@/types/api";
import { formatMoney } from "@/lib/derive";
import { cn } from "@/lib/utils";

export function ResultRow({ result, locale }: { result: PlayerResult; locale: string }) {
  const date = result.date
    ? new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
        .format(new Date(result.date))
        .replace(" г.", "")
    : "—";
  const top = result.position != null && result.position <= 3;
  const place = (
    <span
      className={cn(
        "num grid h-7 min-w-[34px] place-items-center rounded-full px-2 text-[13px]",
        top
          ? "bg-brand text-brand-foreground shadow-[0_0_14px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]"
          : "bg-surface-2",
      )}
    >
      {result.position ?? "—"}
    </span>
  );
  const prize = result.prize != null ? formatMoney(result.prize, result.currency ?? "USD", locale) : "—";
  const name = result.tournamentName ?? result.seriesName ?? "—";

  return (
    <div className="border-b border-ink/7 last:border-b-0">
      {/* mobile */}
      <div className="grid grid-cols-[34px_1fr_auto] items-center gap-3 px-4 py-3 md:hidden">
        {place}
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{name}</div>
          <div className="text-xs text-muted-foreground">{date}</div>
        </div>
        <span className="num text-sm">{prize}</span>
      </div>
      {/* desktop */}
      <div className="hidden grid-cols-[120px_1fr_70px_140px] items-center gap-4 px-5 py-3.5 md:grid">
        <span className="text-[13px] text-muted-foreground">{date}</span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{name}</div>
          {result.seriesName && result.tournamentName && (
            <div className="truncate text-xs text-muted-foreground">{result.seriesName}</div>
          )}
        </div>
        <span className="justify-self-center">{place}</span>
        <span className="num justify-self-end text-[15px]">{prize}</span>
      </div>
    </div>
  );
}
```

<!-- file: web/src/components/players/earnings-chart.tsx -->
```tsx
import type { PlayerResult } from "@/types/api";
import { earningsByYear, formatMoney } from "@/lib/derive";
import { cn } from "@/lib/utils";

const MAX_BAR = 138;

export function EarningsChart({ results, locale, label }: { results: PlayerResult[]; locale: string; label: string }) {
  const years = earningsByYear(results).slice(-6);
  if (years.length === 0) return null;
  const max = Math.max(...years.map((y) => y.total), 1);
  const last = years[years.length - 1];
  const prev = years[years.length - 2];
  const growth = prev && prev.total > 0 ? Math.round(((last.total - prev.total) / prev.total) * 100) : null;

  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{label}</span>
        {growth !== null && (
          <span className={cn("num text-[13px]", growth >= 0 ? "text-brand" : "text-muted-foreground")}>
            {growth >= 0 ? "+" : ""}
            {growth}%
          </span>
        )}
      </div>
      <div className="mt-5 flex h-[170px] items-end gap-2.5">
        {years.map((y, i) => {
          const isLast = i === years.length - 1;
          return (
            <div key={y.year} className="flex flex-1 flex-col items-center gap-2 text-[11px] text-muted-foreground">
              <i
                title={formatMoney(y.total, "USD", locale)}
                className={cn(
                  "block w-full rounded-t-lg rounded-b-[3px] bg-[linear-gradient(180deg,color-mix(in_srgb,var(--accent-brand)_85%,#fff),color-mix(in_srgb,var(--accent-brand)_35%,transparent))]",
                  isLast && "shadow-[0_0_24px_color-mix(in_srgb,var(--accent-brand)_45%,transparent)]",
                )}
                style={{ height: Math.max(6, Math.round((y.total / max) * MAX_BAR)) }}
              />
              <span className={cn(isLast && "font-bold text-foreground")}>{y.year}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-3.5 flex justify-between text-xs text-muted-foreground">
        <span>{last.year}</span>
        <b className="num text-[15px] text-foreground">{formatMoney(last.total, "USD", locale)}</b>
      </div>
    </div>
  );
}
```

<!-- file: web/src/app/[locale]/players/[slug]/page.tsx -->
```tsx
"use client";

import { use, useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePlayer, usePlayers } from "@/hooks/use-players";
import { Tile } from "@/components/ui/tile";
import { StatTile } from "@/components/ui/stat-tile";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { SubscribeButton } from "@/components/players/subscribe-button";
import { ResultRow } from "@/components/players/result-row";
import { EarningsChart } from "@/components/players/earnings-chart";
import { bestResult, finalTables, formatMoney, postTitleAndExcerpt, rankByEarnings } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

const RESULTS_PREVIEW = 10;

export default function PlayerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const locale = useLocale();
  const t = useTranslations("players");
  const { data: player, isLoading } = usePlayer(slug);
  const { data: players } = usePlayers();
  const [showAll, setShowAll] = useState(false);

  if (isLoading) return <PlayerSkeleton />;
  if (!player) return <div className={cn(PAGE, "py-16 text-center text-muted-foreground")}>{t("notFound")}</div>;

  const name = (locale === "ru" && player.nameRu) || player.nameEn;
  const bio = (locale === "ru" && player.bioRu) || player.bio;
  const rank = rankByEarnings(players ?? []).findIndex((p) => p.slug === player.slug) + 1;
  const best = bestResult(player.results);
  const liveStream = player.streams.find((s) => s.isLive);
  const results = [...player.results].sort((a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0));
  const visible = showAll ? results : results.slice(0, RESULTS_PREVIEW);
  const latest = player.posts[0];
  const latestText = latest ? postTitleAndExcerpt(latest.text) : null;
  const eyebrow = [player.flagEmoji && `${player.flagEmoji} ${player.country ?? ""}`.trim(), rank > 0 && t("rank", { rank })]
    .filter(Boolean)
    .join(" · ");

  const links = [
    player.tgChannel && { label: "Telegram", href: `https://t.me/${player.tgChannel}` },
    player.twitchChannel && { label: "Twitch", href: `https://twitch.tv/${player.twitchChannel}` },
    player.youtubeChannel && { label: "YouTube", href: player.youtubeChannel },
    player.hendonmobId && {
      label: "HendonMob",
      href: `https://pokerdb.thehendonmob.com/player.php?a=p&n=${player.hendonmobId}`,
    },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-6")}>
      {/* Cover */}
      <Tile className="grid md:h-[340px] md:grid-cols-[1fr_440px]">
        <div className="relative h-[300px] md:order-2 md:h-auto">
          {player.photoUrl && (
            <Image src={player.photoUrl} alt={name} fill sizes="(min-width: 768px) 440px, 100vw" unoptimized className="object-cover" />
          )}
          <div className="absolute inset-0 bg-[linear-gradient(0deg,var(--surface),transparent_55%)] md:bg-[linear-gradient(90deg,var(--surface)_0%,transparent_35%),linear-gradient(0deg,rgb(10_9_16/0.7),transparent_45%)]" />
          {liveStream && (
            <div className="absolute inset-x-4 bottom-4 flex items-center gap-2 md:inset-x-5 md:bottom-5">
              <LiveBadge />
              {liveStream.title && <GlassPill className="truncate">{liveStream.title}</GlassPill>}
            </div>
          )}
        </div>
        <div className="flex flex-col px-5 pb-6 md:order-1 md:px-[34px] md:py-[30px]">
          <Link href="/players" className="hidden text-[13px] text-muted-foreground hover:text-foreground md:block">
            {t("back")}
          </Link>
          <div className="md:mt-auto">
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h1 className="mb-3.5 mt-2 text-[32px] leading-none md:mt-3 md:text-[54px]">{name}</h1>
            {bio && <p className="line-clamp-3 max-w-[460px] text-[15px] leading-relaxed text-muted-foreground">{bio}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <SubscribeButton playerId={player.id} variant="solid" />
              {links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center rounded-full border border-ink/14 px-3.5 text-[13px] font-semibold transition-colors hover:border-ink/30"
                >
                  {l.label}
                </a>
              ))}
            </div>
          </div>
        </div>
      </Tile>

      {/* Stats */}
      <div className="mt-3 grid grid-cols-2 gap-2.5 md:mt-4 md:grid-cols-4 md:gap-4">
        <StatTile
          tone="accent"
          label={t("earnings")}
          value={player.totalLive != null ? formatMoney(player.totalLive, "USD", locale) : "—"}
          sub={rank > 0 ? t("rank", { rank }) : undefined}
        />
        <StatTile
          label={t("best")}
          value={best?.prize != null ? formatMoney(best.prize, best.currency ?? "USD", locale) : "—"}
          sub={best?.tournamentName ?? undefined}
        />
        <StatTile className="hidden md:flex" label={t("cashes")} value={String(player.results.length)} />
        <StatTile className="hidden md:flex" label={t("finals")} value={String(finalTables(player.results))} />
      </div>

      <div className="mt-3 grid gap-4 md:mt-4 lg:grid-cols-12 lg:items-start">
        {results.length > 0 && (
          <Tile className="lg:col-span-8">
            <div className="flex items-center justify-between px-4 pb-2 pt-4 md:px-5 md:pb-3 md:pt-5">
              <h2 className="text-[17px] md:text-[22px]">{t("results")}</h2>
              <span className="text-xs text-muted-foreground">{t("cashes")}: {results.length}</span>
            </div>
            <div className="hidden grid-cols-[120px_1fr_70px_140px] gap-4 border-b border-ink/7 px-5 py-2 md:grid">
              {(["date", "tournament", "place", "prize"] as const).map((k, i) => (
                <span key={k} className={cn("eyebrow tracking-[0.12em]", i === 2 && "text-center", i === 3 && "text-right")}>
                  {t(k)}
                </span>
              ))}
            </div>
            {visible.map((r) => (
              <ResultRow key={r.id} result={r} locale={locale} />
            ))}
            {results.length > RESULTS_PREVIEW && !showAll && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="w-full cursor-pointer py-4 text-center text-[13px] font-semibold text-brand"
              >
                {t("showAll", { count: results.length })}
              </button>
            )}
          </Tile>
        )}

        <div className="flex flex-col gap-4 lg:col-span-4">
          {results.length > 0 && (
            <Tile className="p-5">
              <EarningsChart results={player.results} locale={locale} label={t("byYear")} />
            </Tile>
          )}
          {latest && latestText && (
            <Tile className="p-5">
              <span className="eyebrow">{t("lastPost")}</span>
              {latestText.title && <h3 className="mb-2 mt-3 text-[17px] leading-tight">{latestText.title}</h3>}
              {latestText.excerpt && (
                <p className="line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">{latestText.excerpt}</p>
              )}
            </Tile>
          )}
        </div>
      </div>
    </div>
  );
}

function PlayerSkeleton() {
  return (
    <div className={cn(PAGE, "pb-16 pt-4 md:pt-6")}>
      <div className="h-[460px] animate-pulse rounded-[22px] bg-surface-2 md:h-[340px]" />
      <div className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[104px] animate-pulse rounded-[22px] bg-surface-2" />
        ))}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Типы + commit**

```bash
npx tsc --noEmit -p . && git add -A web/src && git commit -m "feat(web): player profile with cover, stat tiles, results and earnings chart"
```

---

### Task 12: События

**Files:** Create `web/src/components/events/{event-tile,featured-festival}.tsx`; Rewrite `web/src/app/[locale]/events/page.tsx`; Delete `web/src/components/{event-card,festival-card}.tsx`

- [ ] **Step 1: Файлы**

<!-- file: web/src/components/events/event-tile.tsx -->
```tsx
import { useTranslations } from "next-intl";
import type { Festival } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { GlassPill } from "@/components/ui/glass-pill";
import { festivalMinBuyIn, formatDateRange, formatMoney, slugGradient } from "@/lib/derive";
import { cn } from "@/lib/utils";

export function EventTile({ festival, locale }: { festival: Festival; locale: string }) {
  const t = useTranslations("events");
  const name = (locale === "ru" && festival.nameRu) || festival.nameEn;
  const start = festival.startDate ? new Date(festival.startDate) : null;
  const month = start
    ? new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-US", { month: "short", timeZone: "UTC" })
        .format(start)
        .replace(".", "")
        .toUpperCase()
    : "";
  const buyIn = festivalMinBuyIn(festival);
  const meta: [string, string][] = [
    [t("buyIn"), buyIn ? formatMoney(buyIn.amount, buyIn.currency, locale, buyIn.amount >= 10000) : "—"],
    [t("tournaments"), String(festival.events.length)],
    [t("dates"), formatDateRange(festival.startDate, festival.endDate, locale) || "—"],
  ];

  return (
    <Tile className="transition-transform motion-safe:hover:-translate-y-[3px]">
      <div className="relative aspect-video overflow-hidden" style={{ background: slugGradient(festival.slug) }}>
        <span className="absolute inset-x-5 bottom-4 line-clamp-2 pr-16 font-display text-2xl font-bold leading-none tracking-[-0.03em] text-white/90 md:text-[28px]">
          {festival.location ?? festival.series ?? name}
        </span>
        <GlassPill
          className={cn(
            "absolute left-3 top-3 px-2.5 py-1 text-[11px]",
            festival.status === "ONGOING" && "border-transparent bg-live text-live-foreground",
          )}
        >
          {t(`status.${festival.status}`)}
        </GlassPill>
        {start && (
          <div className="glass absolute bottom-3 right-3 flex h-14 w-[52px] flex-col items-center justify-center rounded-[14px] leading-none">
            <b className="num text-xl">{String(start.getUTCDate()).padStart(2, "0")}</b>
            <span className="mt-1 text-[10px] opacity-75">{month}</span>
          </div>
        )}
      </div>
      <div className="px-4 pb-4 pt-3.5 md:px-[18px] md:pb-[18px] md:pt-4">
        {(festival.series || festival.country) && (
          <span className="eyebrow block truncate">{[festival.series, festival.country].filter(Boolean).join(" · ")}</span>
        )}
        <h3 className="mb-3.5 mt-1.5 line-clamp-2 text-lg leading-tight">{name}</h3>
        <div className="grid grid-cols-3 gap-2 border-t border-ink/8 pt-3">
          {meta.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <span className="block text-[11px] text-muted-foreground">{label}</span>
              <b className="num block truncate text-sm">{value}</b>
            </div>
          ))}
        </div>
      </div>
    </Tile>
  );
}
```

<!-- file: web/src/components/events/featured-festival.tsx -->
```tsx
"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Festival } from "@/types/api";
import { Tile } from "@/components/ui/tile";
import { LiveBadge } from "@/components/ui/live-badge";
import { GlassPill } from "@/components/ui/glass-pill";
import { festivalDayProgress, festivalMinBuyIn, formatDateRange, formatMoney, slugGradient } from "@/lib/derive";

export function FeaturedFestival({ festival, locale }: { festival: Festival; locale: string }) {
  const t = useTranslations("events");
  const name = (locale === "ru" && festival.nameRu) || festival.nameEn;
  const progress = festivalDayProgress(festival, Date.now());
  const buyIn = festivalMinBuyIn(festival);
  const stats: [string, string, boolean][] = [
    [t("tournaments"), String(festival.events.length), false],
    [t("buyIn"), buyIn ? formatMoney(buyIn.amount, buyIn.currency, locale, true) : "—", true],
    [t("dates"), formatDateRange(festival.startDate, festival.endDate, locale) || "—", false],
  ];

  return (
    <Tile className="grid md:h-[300px] md:grid-cols-[1.1fr_1fr]">
      <div className="relative h-[180px] md:h-auto" style={{ background: slugGradient(festival.slug) }}>
        <div className="absolute inset-0 bg-[linear-gradient(0deg,rgb(10_9_16/0.6),transparent_60%)] md:bg-[linear-gradient(90deg,transparent_55%,var(--surface))]" />
        <div className="absolute left-4 top-4 flex gap-2 md:left-5 md:top-5">
          <LiveBadge label={t("ongoing")} />
          {progress && <GlassPill>{t("dayOf", progress)}</GlassPill>}
        </div>
      </div>
      <div className="flex flex-col p-5 md:px-[30px] md:py-7">
        {festival.location && <span className="eyebrow">{festival.location}</span>}
        <h2 className="mt-2.5 text-2xl leading-tight md:text-[34px]">{name}</h2>
        <div className="mt-5 grid grid-cols-3 gap-4 md:mt-auto">
          {stats.map(([label, value, accent]) => (
            <div key={label} className="min-w-0">
              <div className="eyebrow tracking-[0.1em]">{label}</div>
              <div className={accent ? "num mt-1.5 truncate text-lg text-brand md:text-[26px]" : "num mt-1.5 truncate text-lg md:text-[26px]"}>
                {value}
              </div>
            </div>
          ))}
        </div>
        <Link
          href="/streams"
          className="mt-5 inline-flex h-11 w-fit items-center rounded-full bg-brand px-5 text-sm font-semibold text-brand-foreground transition-opacity hover:opacity-90 md:mt-6"
        >
          {t("watch")}
        </Link>
      </div>
    </Tile>
  );
}
```

<!-- file: web/src/app/[locale]/events/page.tsx -->
```tsx
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useFestivals } from "@/hooks/use-festivals";
import { EventTile } from "@/components/events/event-tile";
import { FeaturedFestival } from "@/components/events/featured-festival";
import { PageHeading } from "@/components/ui/page-heading";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { groupFestivalsByMonth } from "@/lib/derive";
import { PAGE } from "@/lib/ui";
import { cn } from "@/lib/utils";

type Tab = "UPCOMING" | "FINISHED";

export default function EventsPage() {
  const t = useTranslations("events");
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>("UPCOMING");
  const { data: festivals, isLoading } = useFestivals(tab);
  const { data: upcoming } = useFestivals("UPCOMING");
  const { data: finished } = useFestivals("FINISHED");
  const { data: ongoing } = useFestivals("ONGOING");

  const list = tab === "FINISHED" ? [...(festivals ?? [])].reverse() : festivals ?? [];
  const groups = groupFestivalsByMonth(list, locale);
  const featured = tab === "UPCOMING" ? ongoing?.[0] : undefined;

  return (
    <div className={cn(PAGE, "pb-16")}>
      <PageHeading
        eyebrow={t("eyebrow")}
        title={t("title")}
        aside={
          <SegmentedTabs
            value={tab}
            onChange={setTab}
            items={[
              { value: "UPCOMING", label: t("upcoming"), count: upcoming?.length },
              { value: "FINISHED", label: t("past"), count: finished?.length },
            ]}
          />
        }
      />

      {featured && (
        <div className="mt-6 md:mt-7">
          <FeaturedFestival festival={featured} locale={locale} />
        </div>
      )}

      {isLoading ? (
        <div className="mt-9 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-[360px] animate-pulse rounded-[22px] bg-surface-2" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <p className="py-16 text-center text-muted-foreground">{t("empty")}</p>
      ) : (
        groups.map((group) => (
          <section key={group.key}>
            <div className="mb-4 mt-9 flex items-center gap-4">
              <h2 className="text-lg md:text-[22px]">{group.label}</h2>
              <span className="eyebrow">{t("seriesCount", { count: group.items.length })}</span>
              <span className="h-px flex-1 bg-ink/9" />
            </div>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {group.items.map((f) => (
                <EventTile key={f.id} festival={f} locale={locale} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
```

- [ ] **Step 2: Удалить старые карточки**

```bash
git rm src/components/event-card.tsx src/components/festival-card.tsx && (grep -rn "event-card\|festival-card" src || echo CLEAN)
```
Expected: `CLEAN`.

- [ ] **Step 3: Типы + commit**

```bash
npx tsc --noEmit -p . && git add -A web/src && git commit -m "feat(web): events page with live festival feature and month-grouped tiles"
```

---

### Task 13: Финальная проверка

- [ ] **Step 1: Тесты, линт, сборка**

```bash
npm test && npm run lint && npm run build
```
Expected: всё зелёное, `next build` завершается без ошибок.

- [ ] **Step 2: Неиспользуемые ключи/импорты** — `grep -rn "home.hero\|ScrollToFeed\|StreamCard\|PlayerCard\|FestivalCard" src` → пусто.

- [ ] **Step 3: Визуальная сверка** — поднять Postgres (`docker compose -f docker-compose.dev.yml up -d` из корня), API (`cd api && npm run seed && npm run dev`), web (`npm run dev`). Открыть `/ru`, `/ru/players`, `/ru/players/<seed-slug>`, `/ru/events`, `/ru/streams` на 1280 и 390, тёмная и светлая темы; сравнить с фреймами Doop (страницы «Раунд 2» и «Раунд 3»). Исправить расхождения отдельными коммитами `fix(web): …`.

- [ ] **Step 4: Контраст** — проверить `text-muted-foreground` на `bg-surface` в обеих темах (≥ 4.5:1; #8F89A3 на #14121C ≈ 5.6:1, #74747A на #FFF ≈ 4.7:1 — ок).

---

### Task 14: Поля из дизайна, которых нет в API (design-first)

Принцип (решение пользователя): фронт повторяет дизайн целиком. Поля, которых пока нет в API, объявляются в `types/api.ts` как **необязательные**, а компоненты показывают соответствующий блок, когда поле пришло. Потом по списку из Step 3 дорабатывается бэкенд.

**Files:** Modify `web/src/types/api.ts`, `web/src/components/events/{event-tile,featured-festival}.tsx`, `web/src/components/feed/post-card.tsx`, `web/src/app/[locale]/players/[slug]/page.tsx`, `web/src/components/home/month-player-tile.tsx`

- [ ] **Step 1: Необязательные поля в типах**

```ts
// Player
  followersCount?: number;      // подписчики (профиль)
  titles?: number;              // браслеты/титулы (StatTile «Браслеты и титулы»)
  city?: string | null;         // «Россия · Москва»
  monthEarnings?: number | null;// призовые за текущий месяц («Игрок месяца»)
// Post
  commentsCount?: number;
// Festival
  coverUrl?: string | null;     // обложка вместо градиента
  guarantee?: number | null;    // GTD
  prizePool?: number | null;    // призовой фонд (feature-плитка)
  entries?: number | null;      // входов
  playersLeft?: number | null;  // осталось игроков
```

- [ ] **Step 2: Рендер при наличии**
  - `EventTile`/`FeaturedFestival`: `coverUrl` → `<Image fill unoptimized>` поверх градиента; `guarantee` заменяет колонку «Турниров» на «Гарантия»; в feature-плитке `entries`/`prizePool`/`playersLeft` вместо «Турниров/Бай-ин» при наличии.
  - `PostCard`: иконка комментариев + `commentsCount` в футере, если поле есть.
  - Профиль: `followersCount` рядом с кнопкой подписки; `titles` → четвёртая `StatTile` вместо «Финальные столы» нет — пятая на desktop не влезает, поэтому `titles` заменяет «Кэши» только если есть; `city` в eyebrow.
  - `MonthPlayerTile` / `HomeBento`: если у игроков есть `monthEarnings`, «Игрок месяца» = max `monthEarnings`, иначе fallback на `totalLive`.

- [ ] **Step 3: Документ разрыва** — `docs/superpowers/specs/2026-11-30-backend-gaps.md`: таблица «поле → где в дизайне → модель Prisma → источник данных (парсер HendonMob / ручной ввод / вычисление)».

- [ ] **Step 4: Commit** `feat(web): optional design fields pending backend support`
