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
