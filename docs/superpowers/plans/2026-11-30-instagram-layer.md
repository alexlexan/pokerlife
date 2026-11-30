# Instagram-слой — план реализации

> Спека: `docs/superpowers/specs/2026-11-30-instagram-layer-design.md`. Ветка `redesign/d2`. Команды из `web/` (кроме Task 1).

**Goal:** сторис по дням с просмотрщиком кружков, лента «Главное/Подписки» + «Сетка/Карусель», профиль в стиле Instagram.
**Architecture:** чистая логика группировки/дней/просмотренных — `src/lib/stories.ts` (Vitest); состояние в `localStorage` через `useSyncExternalStore`; UI — отдельные компоненты в `components/stories`, `components/feed`, `components/players`.

## Task 1 — API: фильтр сторис по игроку
- `api/src/routes/stories.ts`: `GET /stories?player=<slug>` → `where: { player: { slug } }`.
- Проверка: `curl localhost:4000/stories?player=seed-ivan-volkov` возвращает только его сторис.
- Commit `feat(api): filter stories by player`.

## Task 2 — `lib/stories.ts` (TDD)
Интерфейс:
```ts
dayKey(date: string | Date, timeZone?: string): string            // "2026-11-30"
storyDay(key: string, now: number, timeZone?: string): { kind: "today" | "yesterday" | "date"; date: Date }
interface StoryGroup { key: string; source: string; player: Story["player"]; day: string; stories: Story[]; latest: number; seen: boolean }
groupStories(stories: Story[], seen: ReadonlySet<string>, timeZone?: string): StoryGroup[]
mergeSeen(prev: string[], add: string[], max = 500): string[]
```
Тесты: ключ дня в заданной TZ; today/yesterday/date; группы по источнику×дню; сторис внутри по возрастанию; порядок непросмотренные→просмотренные, свежие первыми; `seen` только если просмотрены все; источник без игрока = `tgChannelUsername`; `mergeSeen` без дублей и с обрезкой.
Commit `feat(web): group stories by source and day`.

## Task 3 — хуки состояния
- `hooks/use-seen-stories.ts` — `useSyncExternalStore` поверх `localStorage["pl:seen-stories"]` + `markSeen(id)`.
- `hooks/use-feed-view.ts` — `"grid" | "carousel"`, `localStorage["pl:feed-view"]`.
- `hooks/use-stories.ts` — `useStories({ limit, player })`.

## Task 4 — лента сторис
- `stories/story-group-bubble.tsx` — сегментированное кольцо (`repeating-conic-gradient` + mask), подпись имени и дня, `seen`.
- `stories/stories-section.tsx` — `groupStories`, разделитель дня перед первой не-сегодняшней группой, открытие просмотрщика на группе.

## Task 5 — просмотрщик кружков
- `stories/story-viewer.tsx` (переписать): props `{ groups, startGroup, onClose }`; состояние `[groupIndex, storyIndex]`; видео 1:1 в круге, SVG-кольцо прогресса, полоски группы, время, mute, «Открыть профиль»; авто-переход; desktop — соседние группы и стрелки; mobile — тап-зоны; клавиши; `markSeen`.

## Task 6 — лента: вкладки и карусель
- `ui/view-toggle.tsx`, `feed/post-card-tall.tsx`, `feed/posts-carousel.tsx` (embla).
- `feed/posts-feed.tsx`: `SegmentedTabs` «Главное/Подписки» вместо чипа «Избранное», `ViewToggle`, рендер сетки или карусели.

## Task 7 — профиль в стиле Instagram
- `players/profile-header.tsx`, `players/post-grid-tile.tsx`, `players/profile-tabs.tsx`; переписать `app/[locale]/players/[slug]/page.tsx`.
- Посты игрока приводятся к `Post` (likeCount из `_count.likes`, `player` из профиля) для `PostModal`.

## Task 8 — i18n, проверка
- Ключи: `stories.today/yesterday/openProfile/mute/unmute`, `feed.main/following/viewGrid/viewCarousel`, `players.posts/stats/followersShort/postsShort/watchLive`.
- `npm test && npx tsc --noEmit && npm run lint && npm run build`; визуальная сверка в браузере с рядами 01–03 Doop.
