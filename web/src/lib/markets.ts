// web/src/lib/markets.ts — prediction-market helpers shared by the market card, page and stake panel.

/** What a stake returns if its outcome wins, given the pools now (others may still bet; rounded down like the server). */
export function expectedPayout(amount: number, outcomePool: number, totalPool: number): number {
  if (amount <= 0) return 0;
  return Math.floor((amount * (totalPool + amount)) / (outcomePool + amount));
}

/** Quick-add buttons that fit the balance (the «Все» button is separate). */
export function quickAmounts(balance: number): number[] {
  return [10, 50, 100].filter((n) => n <= balance);
}

export function outcomeLabel(o: { label: string; labelEn: string | null }, locale: string): string {
  return locale === "en" ? (o.labelEn ?? o.label) : o.label;
}

export function marketQuestion(m: { question: string; questionEn: string | null }, locale: string): string {
  return locale === "en" ? (m.questionEn ?? m.question) : m.question;
}

export function marketRules(m: { rules: string | null; rulesEn: string | null }, locale: string): string | null {
  return locale === "en" ? (m.rulesEn ?? m.rules) : m.rules;
}

/** A fresh id per stake attempt: a double click or a retry of the same attempt is not charged twice. */
export function newRequestId(): string {
  return crypto.randomUUID();
}

/** Effective «open» on the client: the server says OPEN and closesAt has not passed (`now` null during SSR → trust the server). */
export function acceptsStakes(m: { status: string; closesAt: string }, now: number | null): boolean {
  return m.status === "OPEN" && (now === null || Date.parse(m.closesAt) > now);
}

/** «Прогноз дня» on the home page: the market still taking stakes with the biggest pool (first one wins a tie). */
export function marketOfDay<M extends { pool: number; status: string; closesAt: string }>(
  markets: readonly M[] | undefined,
  now: number | null,
): M | undefined {
  let best: M | undefined;
  for (const m of markets ?? []) if (acceptsStakes(m, now) && (!best || m.pool > best.pool)) best = m;
  return best;
}

/** The outcomes a card shows: the user's staked ones first (so their pick is never cut off), then by pool, up to `limit`. */
export function shownOutcomes<T extends { id: string; pool: number }>(outcomes: T[], stakedIds: ReadonlySet<string>, limit: number): T[] {
  return [...outcomes]
    .sort((a, b) => Number(stakedIds.has(b.id)) - Number(stakedIds.has(a.id)) || b.pool - a.pool)
    .slice(0, limit);
}
