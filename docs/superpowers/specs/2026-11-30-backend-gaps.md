# Редизайн D2: данные, которых не хватает в API

Дата: 2026-11-30
Контекст: фронт перенесён по дизайну (ветка `redesign/d2`). Поля ниже объявлены в `web/src/types/api.ts` как **необязательные**: блоки появятся сами, как только API начнёт их отдавать. Пока поля нет, фронт показывает запасной вариант (колонка «Fallback»).

| # | Поле (web type) | Где в дизайне | Fallback сейчас | Что сделать в API | Миграция | Статус |
|---|---|---|---|---|---|---|
| 1 | `Player.monthEarnings` | Главная → «Игрок месяца» | лидер по `totalLive` | `GET /players`: сумма `PlayerResult.prize` за текущий календарный месяц (`date >= startOfMonth`) | нет, вычисление | ✅ `8e93f8b` |
| 2 | `Player.followersCount` | Профиль → «12.4K подписчиков» | не показывается | `GET /players/:slug`: `_count: { subscriptions: true }` | нет | ✅ `8e93f8b` |
| 3 | `Player.titles` | Профиль → StatTile «Браслеты и титулы» | StatTile «Финальные столы» | новое поле `Player.titles Int?` (ручной ввод/админка) **или** вычисление `position = 1` по `PlayerResult` | да, если поле | ✅ `8e93f8b` |
| 4 | `Player.city` | Профиль → eyebrow «Россия · Москва» | только страна | новое поле `Player.city String?` (ручной ввод; HendonMob отдаёт город в профиле — можно парсить) | да | ✅ `8e93f8b` |
| 5 | `Festival.coverUrl` | События → обложки карточек и feature-плитки | фирменный градиент + город | новое поле `Festival.coverUrl String?` (загрузка в S3 `s3.novps.io`) | да | ✅ `8e93f8b` |
| 6 | `Festival.guarantee`, `guaranteeCurrency` | События → колонка «Гарантия» | колонка «Турниров» | новые поля `Festival.guarantee Float?`, `guaranteeCurrency String?` (GTD главного события) | да | ✅ `8e93f8b` |
| 7 | `Festival.prizePool` | События → feature «Призовой» | «Бай-ин» | `GET /festivals`: сумма `Event.prizePool` по событиям фестиваля | нет | ✅ `8e93f8b` |
| 8 | `Festival.entries` | События → feature «Входов» | «Турниров» | новое поле `Event.entries Int?` + сумма в `/festivals` (HendonMob / ручной ввод) | да | ✅ `8e93f8b` |
| 9 | `Festival.playersLeft` | События → feature «Осталось» | «Даты» | новое поле `Festival.playersLeft Int?` (ручное обновление во время серии) | да | ✅ `8e93f8b` |
| 10 | `Post.commentsCount` | Лента → иконка комментариев | не показывается | нужна модель `Comment` + API — отдельная фича; иначе убрать из дизайна | да (фича) | ⏳ отдельная фича |

## Не в API, но было в макетах — решено не делать

- Расписание и записи стримов — убрано из дизайна по решению пользователя.
- Блайнды / «осталось игроков» в live-плитке главной — данные стрима этого не знают; плитка показывает title/viewers/платформу.
- Фильтры игроков «Россия / СНГ / Мир» — нужна классификация `country → region`; сейчас «Все / В эфире».

## Как заполнять ручные поля

Пока нет админки (Phase 5), значения ставятся через внутренние эндпоинты с заголовком `x-sync-secret`:

```bash
curl -X PATCH $API/players/<slug>   -H "x-sync-secret: $SYNC_SECRET" -H 'content-type: application/json' -d '{"city":"Moscow","titles":2}'
curl -X PATCH $API/festivals/<slug> -H "x-sync-secret: $SYNC_SECRET" -H 'content-type: application/json' -d '{"coverUrl":"https://…","guarantee":5000000,"guaranteeCurrency":"EUR","playersLeft":6}'
```
`null` очищает поле. `POST /festivals/sync` тоже принимает эти поля, а у событий — `prizePool` и `entries`.

## Порядок работ (выполнено)

1. Без миграций: #1, #2, #7 — только сервисы `api/src`.
2. Одна миграция Prisma: #3 (если поле), #4, #5, #6, #8, #9 → `prisma migrate dev --name design_d2_fields`, обновить `seed.ts` демо-значениями.
3. Отдельно обсудить #10 (комментарии).
