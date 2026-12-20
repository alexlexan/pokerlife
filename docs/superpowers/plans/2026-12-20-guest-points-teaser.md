# Очки для гостя — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** гость видит чип очков в шапке и в ☰, попап «как заработать / на что потратить» и кнопку «Войти и забрать +15».

**Architecture:** только веб. `PointsChip` для гостя отдаёт новый `GuestPointsChip`; `PointsPopoverBody` получает гостевой
вариант пропсов (union `guest: true`); в ☰ гостевая ветка `Account` добавляет чип и строку «В магазин». Событие GA4
`guest_points`. Spec: `docs/superpowers/specs/2026-12-20-guest-points-teaser-design.md`.

**Tech Stack:** Next.js 16, next-auth, next-intl, base-ui Popover, Tailwind v4, vitest (только чистая логика).

Работа — в worktree `../PokerLife-guest-points` (ветка `feat/guest-points`) от `origin/main`; основной checkout остаётся на
`main` (там идут прогоны редакции).

---

### Task 1: бонус за вход и событие GA4

**Files:**
- Create: `web/src/entities/points/model/signup-bonus.ts`
- Modify: `web/src/entities/points/index.ts`
- Modify: `web/src/shared/lib/analytics/events.ts` (тип `AnalyticsEvents`)
- Modify: `docs/superpowers/specs/2026-12-17-ga4-events-design.md` (таблица событий)

- [ ] **Step 1:** `signup-bonus.ts`:

```ts
// web/src/entities/points/model/signup-bonus.ts — points a new account gets; the API's SIGNUP_BONUS
// (api/src/lib/points/ledger.ts) is the source: change both together.
export const SIGNUP_BONUS = 15;
```

- [ ] **Step 2:** в `index.ts` — `export { SIGNUP_BONUS } from "./model/signup-bonus";`, комментарий шапки: «points balance
  (signed in) and the sign-up bonus shown to guests».
- [ ] **Step 3:** в `AnalyticsEvents` после `daily_checkin`:

```ts
  /** a guest opened the points popover or pressed «+15» / «Войти и забрать» (then goes to sign-in) */
  guest_points: { action: "open" | "claim"; place: "header" | "popover" | "menu" };
```

- [ ] **Step 4:** строка в таблицу GA4-spec: `| Guest: points popover / «+15» | guest_points | action, place | widgets/points-chip, ☰ |`.
- [ ] **Step 5:** `cd web && npx tsc --noEmit` — без ошибок. Commit.

### Task 2: тексты

**Files:** `web/messages/ru.json`, `web/messages/en.json`, раздел `shop.popover`.

- [ ] **Step 1:** RU:

```json
"guestTitle": "Очки PokerLoop",
"guestLead": "{n} очков за вход, потом +10 каждый день",
"guestClaim": "Забрать +{n}",
"guestSignIn": "Войти и забрать +{n}",
"guestChipLabel": "Очки PokerLoop: войди и получи +{n}"
```

EN:

```json
"guestTitle": "PokerLoop points",
"guestLead": "{n} points for signing up, then +10 every day",
"guestClaim": "Claim +{n}",
"guestSignIn": "Sign in and claim +{n}",
"guestChipLabel": "PokerLoop points: sign in to get +{n}"
```

- [ ] **Step 2:** `npx vitest run` (есть проверка паритета ключей сообщений, если она есть) — зелёный. Commit.

### Task 3: попап в гостевом виде

**File:** `web/src/widgets/points-chip/ui/points-popover.tsx`

- [ ] **Step 1:** пропсы — union:

```ts
type Signed = {
  guest?: false;
  points: number;
  checkinAvailable: boolean;
  onCheckin: () => void;
  pending: boolean;
  onNavigate: () => void;
};
/** a guest: no balance, bonus or ticket progress; «Войти и забрать» instead of «История очков» */
type Guest = { guest: true; onNavigate: () => void };
export type PointsPopoverBodyProps = Signed | Guest;
```

- [ ] **Step 2:** в теле: `progress` только для `!props.guest`; верх для гостя —
  `PopoverTitle` = `t("popover.guestTitle")` и `<p className="mt-2 text-sm text-muted-foreground">{t("popover.guestLead", { n: SIGNUP_BONUS })}</p>`;
  для залогиненного — прежний блок (баланс + бонус дня). Блоки «Заработать»/«Потратить» не меняются. Низ для гостя:

```tsx
<div className="mt-4 grid grid-cols-2 gap-2.5">
  <button type="button" onClick={() => { track("guest_points", { action: "claim", place: "popover" }); goToSignIn(); }}
    className={pill({ tone: "solid", size: "md" })}>
    {t("popover.guestSignIn", { n: SIGNUP_BONUS })}
  </button>
  <Link href="/shop" onClick={onNavigate} className={pill({ tone: "ghost", size: "md" })}>{t("popover.toShop")}</Link>
</div>
```

- [ ] **Step 3:** `npx tsc --noEmit`. Commit.

### Task 4: гостевой чип

**Files:**
- Create: `web/src/widgets/points-chip/ui/chip-styles.ts` (общие `CHECKIN` и класс чипа, вынесены из `points-chip.tsx`)
- Create: `web/src/widgets/points-chip/ui/guest-points-chip.tsx`
- Modify: `web/src/widgets/points-chip/ui/points-chip.tsx`

- [ ] **Step 1:** `chip-styles.ts`:

```ts
import { cn } from "@/lib/utils";
export const CHECKIN = "cursor-pointer rounded-full bg-brand text-xs font-semibold text-brand-foreground transition-opacity hover:opacity-88 disabled:opacity-60";
export const chipClass = (className?: string) =>
  cn("flex h-9 items-center gap-1 rounded-full border border-ink/9 bg-surface pl-2.5 pr-1", className);
```

- [ ] **Step 2:** `guest-points-chip.tsx` — те же пропсы, что у `PointsChip`. Кнопка «+15» (`compact` → `+{n}`, иначе
  `guestClaim`) → `track("guest_points", { action: "claim", place: popover ? "header" : "menu" })` + `goToSignIn()`.
  `popover={false}`: `<div>` с `Coin` + кнопкой. Иначе `Popover` как у залогиненного: `PopoverTrigger` = кнопка с `Coin`
  и `aria-label={guestChipLabel}`; на открытие — `track("guest_points", { action: "open", place: "header" })`; тот же
  обход outside-press для кнопки «+15»; `PopoverContent` → `<PointsPopoverBody guest onNavigate={() => setOpen(false)} />`.
- [ ] **Step 3:** в `PointsChip`: `const { data: session, status } = useSession();` и после всех хуков
  `if (status === "unauthenticated") return <GuestPointsChip className={className} compact={compact} popover={popover} />;`
  перед `if (!session || !data) return null;`. Стили берутся из `chip-styles.ts`. Обновить JSDoc («Nothing for guests» →
  гостю — GuestPointsChip; пока сессия грузится — ничего).
- [ ] **Step 4:** `npx tsc --noEmit && npx eslint src/widgets/points-chip`. Commit.

### Task 5: ☰ на телефоне

**File:** `web/src/components/mobile-menu.tsx`

- [ ] **Step 1:** вынести строку «В магазин» в `function ShopRow({ onNavigate })` (та же разметка, что сейчас у
  залогиненного).
- [ ] **Step 2:** ветка гостя `Account`:

```tsx
if (!user) {
  return (
    <div className="mt-1 flex flex-col gap-3">
      <button type="button" onClick={goToSignIn} className={cn(pill({ tone: "solid" }), "w-full")}>{auth("signIn")}</button>
      <PointsChip className="w-fit" popover={false} />
      <ShopRow onNavigate={onNavigate} />
    </div>
  );
}
```

  Обновить комментарий `Account` (гость: «Войти», чип с +15 и «В магазин»).
- [ ] **Step 3:** `npx tsc --noEmit && npx eslint src/components/mobile-menu.tsx`. Commit.

### Task 6: проверка

- [ ] `cd web && npx tsc --noEmit && npm run lint && npx vitest run && npm run build`.
- [ ] `npm run dev` с локальным api; браузер без входа на 1280 / 1024 / 390, тёмная и светлая, `/` и `/en`: чип виден,
  попап без баланса, «+15» и «Войти и забрать» ведут на `/sign-in?...`, в `window.dataLayer` появляются `guest_points`.
  Залогиненный — чип как раньше.
- [ ] Push ветки, PR.
