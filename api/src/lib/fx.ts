/**
 * Static FX table for normalising prizes to USD (sums never mix currencies). Writes accept any ISO-shaped code;
 * one missing here is stored as is and its USD amount is null (left out of USD sums) until it is added.
 * Units of the currency per 1 USD, approximate rates as of 2026-12-01.
 * Обновлять раз в квартал (and re-run the prizeUsd / prizePoolUsd backfill if rates move a lot).
 */
const PER_USD: Record<string, number> = {
  USD: 1,
  EUR: 0.86,
  GBP: 0.75,
  RUB: 80,
  CAD: 1.39,
  AUD: 1.52,
  JPY: 150,
  CNY: 7.1,
  HKD: 7.8,
  KRW: 1390,
  PHP: 57,
  VND: 26300,
  INR: 88,
  BRL: 5.4,
  MXN: 18.5,
  CZK: 21,
  PLN: 3.65,
  UAH: 41.5,
  KZT: 525,
  BYN: 3.3,
  GEL: 2.7,
  AMD: 385,
  AZN: 1.7,
  TRY: 42,
  THB: 32.5,
  ZAR: 17.5,
  CHF: 0.8,
  SEK: 9.4,
  NOK: 10.1,
  DKK: 6.45,
  // added 2026-12-02, approximate
  MOP: 8.0,
  SGD: 1.3,
  NZD: 1.75,
  ILS: 3.3,
  ARS: 1450,
  TWD: 31,
  HUF: 330,
  AED: 3.67,
};

/** Amount in whole USD; `null` currency means USD (legacy rows). Unknown currency or no amount → null, never a guess. */
export function toUsd(amount: number | null | undefined, currency: string | null | undefined): number | null {
  if (amount == null || !Number.isFinite(amount)) return null;
  const code = (currency ?? "USD").trim().toUpperCase();
  const rate = Object.prototype.hasOwnProperty.call(PER_USD, code) ? PER_USD[code] : undefined;
  if (rate == null) return null;
  return code === "USD" ? amount : Math.round(amount / rate);
}
