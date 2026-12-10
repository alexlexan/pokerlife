# Прогнозы и очки — дизайн

Дата: 2026-12-10. Статус: дизайн согласован владельцем, типы стартовых рынков выбираются позже.
Макеты: Doop, страница «Прогнозы» — https://doop.design/c/xokAQoqFkI?page=OWQdVJFsPM

## Цель

Социальная механика без денег: пользователи ставят бесплатные очки на исходы покерных событий (в духе Polymarket),
копят общий баланс, позже обменивают очки на призы. Задача этого этапа — заложить архитектуру, которая не зависит
от того, какие типы рынков мы выберем.

## Решения владельца

- Механика **пула** (parimutuel): процент на исходе = доля пула на нём; победители делят весь пул пропорционально
  ставкам. Цен, ликвидности и продажи позиции нет.
- Очки приходят: **100** при регистрации, **10** за ежедневный чекин (кнопка).
- Ставка — любое целое число очков в пределах баланса.
- Таблица лидеров — **только по общему балансу**, без сезонов и сбросов.
- Где на сайте: раздел «Прогнозы» + карточка рынка на странице серии (вкладка «Прогнозы») и в ленте; баланс и
  чекин в шапке.
- Типы рынков (кто выиграет / да-нет / больше-меньше / прочее) — позже. Архитектура от них не зависит.

## Жёсткие правила

- Очки нельзя купить, вывести в деньги или передать другому пользователю. Иначе это азартная игра с лицензией
  (РФ) и отказ App Store; и это против позиционирования «спортивное медиа, а не казино».
- Комиссии нет: весь пул уходит победителям.
- Ставку нельзя отменить. Аннулированный рынок или рынок без ставок на победивший исход — всем возврат.

## Данные (Prisma)

```prisma
model Market {
  id          String         @id @default(cuid())
  slug        String         @unique
  kind        String         // свободная метка: WINNER | YES_NO | OVER_UNDER | … — UI выбирает подпись, логика не зависит
  question    String         // RU
  questionEn  String?
  rules       String?        // как рассчитается, RU (EN — rulesEn)
  rulesEn     String?
  festivalId  String?        // все связи необязательны
  eventId     String?
  playerId    String?
  closesAt    DateTime       @db.Timestamptz(3)   // после — ставки не принимаются
  status      MarketStatus   @default(OPEN)
  winnerId    String?        // MarketOutcome.id после расчёта
  resolvedAt  DateTime?
  createdBy   String         // агент или оператор (журнал)
  outcomes    MarketOutcome[]
  stakes      Stake[]
  createdAt   DateTime       @default(now())
  updatedAt   DateTime       @updatedAt
}
enum MarketStatus { DRAFT OPEN CLOSED RESOLVED VOID }

model MarketOutcome {
  id        String  @id @default(cuid())
  marketId  String
  label     String   // «Да», «Больше 1 500», имя игрока
  labelEn   String?
  playerId  String?  // для «кто выиграет»: аватар и ссылка на профиль
  sort      Int      @default(0)
  pool      Int      @default(0)   // сумма ставок на исход (кэш, пересчитывается в транзакции ставки)
  @@unique([marketId, label])
}

model Stake {
  id         String   @id @default(cuid())
  userId     String
  marketId   String
  outcomeId  String
  amount     Int      // > 0
  payout     Int?     // после расчёта: выигрыш или возврат; 0 = проиграла
  createdAt  DateTime @default(now())
  @@index([marketId]) @@index([userId, createdAt])
}

model PointsEntry {          // журнал: каждое изменение баланса — одна строка
  id        String       @id @default(cuid())
  userId    String
  delta     Int          // + начисление, − списание
  reason    PointsReason
  key       String       @unique  // идемпотентность: signup:<user> | checkin:<user>:<YYYY-MM-DD> | stake:<stakeId> | payout:<stakeId> | refund:<stakeId>
  marketId  String?
  createdAt DateTime     @default(now())
  @@index([userId, createdAt])
}
enum PointsReason { SIGNUP CHECKIN STAKE PAYOUT REFUND ADJUST SPEND }   // SPEND — будущий магазин

// User: + points Int @default(0) (индекс для лидерборда), + lastCheckinAt DateTime?
```

Инвариант: `User.points = SUM(PointsEntry.delta)` для пользователя. Баланс меняется только функцией
`applyPoints(tx, userId, delta, reason, key)` внутри транзакции: вставка `PointsEntry` (уникальный `key` гасит
повтор) и `UPDATE User SET points = points + delta WHERE id = ? AND points + delta >= 0` (0 строк → «не хватает
очков», откат). Проверка инварианта — тестом и разовой командой оператора.

## Модуль `api/src/lib/points/`

- `applyPoints` — единственная точка изменения баланса (см. выше).
- `placeStake(userId, marketId, outcomeId, amount)` — одна транзакция: рынок `OPEN` и `now < closesAt`, исход этого
  рынка, `amount` целое ≥ 1; списание `STAKE`; `Stake`; `outcome.pool += amount`.
- `settle(marketId, winnerOutcomeId)` — чистая функция расчёта + транзакция:
  `payout_i = floor(stake_i × totalPool / winnerPool)`; остаток от округления сгорает (пишется в журнал рынка).
  `winnerPool = 0` → возврат всем (`REFUND`). Рынок → `RESOLVED`.
- `voidMarket(marketId)` — возврат всем, рынок → `VOID`.
- `checkin(userId)` — `+10`, ключ `checkin:<user>:<UTC-дата>`; повтор в тот же день — без изменений, ответ
  «уже сегодня».
- Бонус при регистрации — в создании пользователя (`signup:<user>`, `+100`).

Расчёт пула — чистая функция без БД (`computePayouts(stakes, winnerId)`), её и тестируем подробно.

## API

Публичное (кэшируемое, без пользователя):
- `GET /markets?status=open|closed|resolved&festival=<slug>&cursor=` — список карточек: вопрос, тип, связи,
  `closesAt`, статус, исходы с `pool` и `pct`, общий пул, число прогнозов.
- `GET /markets/:slug` — то же + правила + последние прогнозы (имя, исход, сумма, время).
- `GET /points/leaderboard?cursor=` — по `User.points`.

Пользовательское (`requireAuth`, не кэшируется):
- `GET /me/points` — баланс, «в ставках», место, доступен ли чекин.
- `POST /me/checkin`.
- `POST /markets/:slug/stakes` `{outcomeId, amount}` → новая доля, баланс.
- `GET /me/stakes?status=` — «Мои прогнозы».
- В `GET /markets*` для вошедшего — его ставки на исходах отдельным запросом `GET /me/stakes?market=<slug>`
  (публичные ответы остаются общими для кэша, как лайки в `/posts/stats`).

Агентское (`/agent/*`, CLI `nr`):
- `nr markets create --json '{kind,question,questionEn,rules,festival,event,player,closesAt,outcomes:[{label,labelEn,player}]}'`
  — рынок создаётся в `DRAFT`; `nr markets open <slug>`; `nr markets list|get`.
- Только оператор (`nr-admin`, `guard.ts` `OPERATOR_COMMANDS`): `markets resolve <slug> --winner <outcome>`,
  `markets void <slug>`, `points adjust <user> <delta> --note`. Расчёт двигает очки — подтверждает человек.
- Автоматический расчёт по данным (data-desk + результаты Hendon Mob / сайта серии) — после выбора типов рынков;
  тогда агент предлагает исход, оператор подтверждает.

Закрытие по времени: `OPEN` рынок с `closesAt` в прошлом считается закрытым при чтении и при ставке; фоновая
задача (или любой запрос) переводит его в `CLOSED`.

## Сайт (web)

Макеты в Doop: список рынков, страница рынка со ставкой, шторка ставки (mobile), рынки на странице серии и в
ленте, таблица лидеров. Компоненты холста: `PointsChip`, `OutcomeRow`, `MarketCard`, `LeaderRow`; `NavBar`
получил раздел «Прогнозы» и состояние `user=signed`.

- `/[locale]/predictions` — вкладки «Открытые / Ждут результата / Рассчитанные», справа баланс с чекином,
  «Мои прогнозы», топ лидеров.
- `/[locale]/predictions/[slug]` — исходы, панель ставки (сумма, быстрые +10/+50/+100/Все, ожидаемая выплата
  `stake × (pool + stake) / (outcomePool + stake)`), последние прогнозы, правила расчёта.
- `/[locale]/predictions/leaderboard`.
- Страница серии: вкладка «Прогнозы», если у серии есть рынки. Лента: карточка рынка как один из элементов.
- Шапка: `PointsChip` (баланс, «+10 чекин», пока не взят) для вошедших.
- RU и EN для всех текстов; вопрос и исходы — из `question`/`questionEn`, `label`/`labelEn`.

## Ошибки и граничные случаи

- Ставка больше баланса, на закрытый рынок, на чужой исход, нецелая или ≤ 0 → 4xx с кодом, баланс не меняется.
- Двойной клик/повтор запроса: чекин и бонус — идемпотентны по `key`; ставка — по клиентскому `requestId`
  (`key = stake:<requestId>`), повтор возвращает ту же ставку.
- Пользователь удалён — ставки остаются в пуле, выплата пропускается (сгорает).
- Забаненный пользователь (`bannedAt`) не может ставить и делать чекин.
- Повторный расчёт рынка запрещён (статус не `OPEN/CLOSED` → 409). Ошибочный расчёт исправляется оператором через
  `points adjust` с записью в журнал.

## Тесты

- `computePayouts`: пропорции, округление вниз и сгорающий остаток, единственный победитель, нет ставок на
  победителя → возврат, аннулирование.
- `applyPoints`: повтор ключа, уход в минус → откат.
- Маршруты: ставка (успех, мало очков, закрытый рынок, чужой исход), чекин дважды за день, `resolve`/`void` только
  оператором, повторный расчёт → 409.
- Контракты (`api/src/contracts`) для новых ответов, как у остальных публичных маршрутов.

## Позже (не в этом этапе)

- Типы рынков и их авто-открытие агентами (data-desk знает расписание и составы финальных столов).
- Магазин обмена очков (`PointsReason.SPEND`).
- Уведомления о расчёте рынка (TG-бот).
