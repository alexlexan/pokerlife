# PokerLife — редизайн «D2 Night Bento»

Дата: 2026-11-30
Макеты: Doop, холст «PokerLife — Redesign» (`/c/xokAQoqFkI`)
- Главная: страница «Раунд 2» — фреймы `D2 — Dark theme (desktop/mobile)`, `D2 — Light theme (desktop/mobile)`
- Игроки, Профиль, События, Стримы: страница «Раунд 3» (desktop + mobile, тёмная тема)

## Цель

Сделать сайт «стильно и модно, но не чересчур броско». Убрать hero и сразу показывать живой контент: сторис, текущий эфир, ленту. Тёмная и светлая темы — один бренд.

## Объём

Меняется **только `web/`**. API, Prisma и парсер не трогаем. Блоки, для которых нет данных, вычисляем из существующих данных или не показываем (см. «Данные»).

Вне объёма: комментарии, число подписчиков, браслеты/титулы, GTD и обложки событий, расписание и записи стримов, админка.

## Дизайн-система

### Токены (`web/src/app/globals.css`)

Новые семантические переменные; существующие shadcn-переменные мапятся на них, чтобы `bg-card`, `text-muted-foreground` и т. п. продолжали работать.

| Токен | Dark (`.dark`, по умолчанию) | Light (`:root`) | Роль |
|---|---|---|---|
| `--ground` | `#0A0910` | `#F6F6F4` | фон страницы |
| `--surface` | `#14121C` | `#FFFFFF` | карточки, плитки |
| `--surface-2` | `#1E1A2A` | `#EEEEEB` | чипы, инпуты, hover |
| `--ink` | `#F4F1FA` | `#17171A` | основной текст |
| `--muted-ink` | `#8F89A3` | `#74747A` | вторичный текст |
| `--line` | `#2B2638` | `#E4E4E0` | разделители |
| `--accent-brand` | `#FF3D8B` | `#E8247A` | единственный сильный акцент |
| `--accent-brand-ink` | `#0A0910` | `#FFFFFF` | текст на акценте |
| `--live` | `#FFB547` | `#F2A20C` | LIVE, «в эфире» |
| `--live-ink` | `#0A0910` | `#1A1206` | текст на LIVE |

Маппинг shadcn: `--background→ground`, `--foreground→ink`, `--card→surface`, `--popover→surface`, `--secondary/--muted/--accent→surface-2`, `--muted-foreground→muted-ink`, `--border/--input→ink @ 9%`, `--primary/--ring→accent-brand`, `--primary-foreground→accent-brand-ink`.
В `@theme inline` добавить `--color-ground`, `--color-surface`, `--color-surface-2`, `--color-ink`, `--color-live`, `--color-live-foreground`, `--color-brand`, `--color-brand-foreground`.

Радиусы: `--radius: 1rem` (карточки 16px, плитки bento 22px = `rounded-[22px]`), пилюли — `rounded-full`.

### Шрифты

`next/font/google` в `app/[locale]/layout.tsx`, обе гарнитуры с `cyrillic`:
- **Unbounded** 500/600/700 → `--font-display` (заголовки, крупные цифры; `tracking-[-0.03em]`)
- **Onest** 400/500/600/700 → `--font-sans` (текст; заменяет Golos Text)

Утилиты: `font-display`; цифры — `font-display tabular-nums`.

### Атмосфера

- **Аура:** два radial-gradient (акцент 22% слева сверху, live 13% справа сверху; в светлой теме 16% / 9%) — фиксированный слой за контентом в layout.
- **Зерно:** SVG `feTurbulence` (url-encoded data URI) поверх всей страницы, `opacity .07` + `mix-blend-overlay` (тёмная), `.05` + `multiply` (светлая), `pointer-events-none`.
- **Стекло** только для шапки (`bg-ground/70 backdrop-blur-xl`) и бейджей поверх фото (`bg-black/45 backdrop-blur border-white/15`).
- Плитки: `bg-surface border border-ink/9 shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]`.

### Тема

`ThemeProvider defaultTheme="dark"` (D2 — основной вид), `enableSystem` выключить; переключатель в шапке остаётся.

## Компоненты (`web/src/components/`)

Каждый компонент — один файл, одна задача. Имена совпадают с компонентами в Doop.

| Компонент | Файл | Назначение |
|---|---|---|
| `LiveBadge` | `ui/live-badge.tsx` | пилюля LIVE с пульсирующей точкой и свечением |
| `GlassPill` | `ui/glass-pill.tsx` | стеклянная метка поверх фото |
| `SegmentedTabs` | `ui/segmented-tabs.tsx` | вкладки-пилюли со счётчиком (`items`, `value`, `onChange`) |
| `SearchField` | `ui/search-field.tsx` | поиск с иконкой |
| `StatTile` | `ui/stat-tile.tsx` | label / крупное число / подпись, `tone="accent"` |
| `Tile` | `ui/tile.tsx` | базовая bento-плитка (фон, рамка, радиус) |
| `Header` | `header.tsx` (переписать) | стеклянная шапка, активный пункт — пилюля `surface-2` |
| `MobileTabBar` | `mobile-tab-bar.tsx` | нижняя навигация < `md`: Лента, Игроки, Эфир, События, Поиск (Поиск → `/players`) |
| `StoryBubble` | `stories/story-card.tsx` (рестайл) | кольцо акцентом, просмотренные — `line` |
| `PostCard` | `feed/post-card.tsx` (рестайл) | фото сверху, категория стеклом, автор, заголовок, 2 строки, лайки, «Читать» |
| `LiveTile` | `streams/live-tile.tsx` | плитка эфира: фото, LIVE, зрители, платформа, заголовок, стример; `size="lg"` |
| `PlayerTile` | `players/player-tile.tsx` | фото 1:1, место, страна, имя, призовые, «В эфире» |
| `PlayerRow` | `players/player-row.tsx` | аватар, имя, мета, точка «в эфире» |
| `ResultRow` | `players/result-row.tsx` | дата, турнир, место (1–3 акцентом), приз; `compact` для мобилки |
| `EarningsChart` | `players/earnings-chart.tsx` | столбики призовых по годам (CSS, без библиотек) |
| `EventTile` | `events/event-tile.tsx` | обложка-градиент, статус, дата-плашка, город, бай-ин, призовой, даты |
| `EventRow` | `events/event-row.tsx` | дата-плитка + название + мета (сайдбар главной) |
| `Countdown` | `events/countdown.tsx` | дн : ч : мин до старта, клиентский тик раз в минуту |

Удалить после переноса: `hero-section.tsx`, `featured-player-card.tsx`, `scroll-to-feed-button.tsx`, `streams-carousel.tsx`, `stream-card.tsx`, `player-card.tsx`, `event-card.tsx`, `festival-card.tsx`, `feed/category-colors.ts` (категории становятся стеклянными пилюлями без своих цветов).

## Страницы

### Главная `/[locale]`
Desktop (12 колонок, `max-w-[1280px]`, поля 56px; < `lg` — одна колонка):
1. Сторис (рейл).
2. Bento: `LiveTile size=lg` (8 колонок, 452px) + колонка из двух плиток: «Игрок недели» и «Ближайшее событие» с `Countdown`.
3. Лента (8 колонок): заголовок + чипы категорий + «Избранное» (для авторизованных) → сетка 2 колонки `PostCard`, infinite scroll (`usePosts`, как сейчас). Клик — существующий `PostModal`.
4. Сайдбар (4 колонки, sticky): «Мои подписки» (`PlayerRow`, только авторизованным), «Топ по призовым» (3 строки), «Календарь» (3 `EventRow`).

Mobile: сторис → `LiveTile lg` → две мини-плитки (игрок недели, отсчёт) → чипы → лента в 1 колонку → `MobileTabBar`.

### Игроки `/players`
Заголовок `Игроки` + eyebrow «N профессионалов» + `SearchField`. `SegmentedTabs`: Все / В эфире (по `useStreams`, `isLive && player`). Сортировка по `totalLive` ↓, место = индекс. Сетка 4 / 2 колонки `PlayerTile`.

### Профиль `/players/[slug]`
Обложка-плитка: «← Игроки», eyebrow (страна · место в рейтинге, если вычислимо), имя, bio, «Подписаться» (существующий `use-subscription`), ссылки Telegram/Twitch/YouTube/HendonMob; справа фото, при `streams.some(isLive)` — LIVE + стеклянная подпись с title.
`StatTile` ×4: Призовые в лайве (`totalLive`, accent) · Лучший результат (`bestCash` + турнир с максимальным `prize`) · Кэши (`results.length`) · Финальные столы (`position <= 9`).
Ниже: Результаты (`ResultRow`, первые 10 + «Показать все» раскрывает список) | `EarningsChart` (сумма `prize` по годам из `results`) + последний пост.
Mobile: обложка во всю ширину с фото, 2 `StatTile`, `ResultRow compact`.

### События `/events`
`SegmentedTabs`: Предстоящие / Прошедшие (как сейчас, `useFestivals`). Если есть фестиваль `ONGOING` — большая плитка сверху (название, город, «день N из M», число событий, суммарный `prizePool`, если есть). Остальные — сгруппированы по месяцу `startDate`, сетка 3 / 1 `EventTile`. Бай-ин — минимальный `buyIn` среди `events`.

### Стримы `/streams`
Только эфиры, которые идут сейчас (`isLive`), сортировка по `viewerCount` ↓. Первый — `LiveTile lg` (2×2 ячейки), остальные — сетка 3 / 2 колонки. Eyebrow «Сейчас в эфире · N», справа «Всего смотрят X». Офлайн-каналы, расписание и записи не показываем. Пусто — пустое состояние «Сейчас никто не в эфире».

## Данные (только фронт)

| Блок | Источник |
|---|---|
| Live-плитка главной | `useStreams` → `isLive`, max `viewerCount`; нет эфиров → плитка ближайшего события на её месте |
| Игрок недели | `usePlayers` → игрок с max `totalLive` (до появления данных о свежих результатах в списке) |
| Ближайшее событие | `useFestivals("UPCOMING")` → min `startDate` |
| Топ по призовым | `usePlayers`, top-3 по `totalLive` |
| Подписки | `use-subscription` (уже есть) |
| Обложка события | детерминированный градиент из `--accent-brand`/`--live` по хешу slug + город крупно; без фото |

Не показываем: комментарии, подписчиков, GTD, браслеты, блайнды/«осталось игроков».

## i18n

Новые ключи — в `messages/ru.json` и `messages/en.json` (eyebrows, «Игрок недели», «Ближайшее событие», «Топ по призовым», «Календарь», «Читать», «Сейчас в эфире · {count}», «Всего смотрят», «Кэши», «Финальные столы», «Показать все», пустые состояния). Хардкод-строк `locale === "ru" ? … : …` в новых компонентах нет.

## Состояния

- Скелетоны повторяют форму плиток (`bg-surface-2 animate-pulse`, те же радиусы).
- Ошибки — существующий `ErrorBoundary` на каждый блок главной.
- Пустые состояния — текст `muted-ink` в плитке.
- Анимации: hover карточек `-translate-y-[3px]`, пульс LIVE; всё в `motion-safe:`.

## Проверка

- `npm run lint` и `npm run build` в `web/` без ошибок.
- Визуальная сверка каждой страницы с фреймом Doop на 1280 и 390 в тёмной и светлой темах (dev-сервер + seed: `api` `npm run seed`).
- Контраст текста на `surface` ≥ 4.5:1 в обеих темах (muted-ink на surface — проверить).
