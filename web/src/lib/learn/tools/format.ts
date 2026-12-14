// web/src/lib/learn/tools/format.ts — percentages in the calculators, formatted for the locale («60,8 %» / "60.8%").
"use client";
import { useFormatter } from "next-intl";

/** A 0..1 share as a percentage with one decimal. */
export function usePct() {
  const format = useFormatter();
  return (x: number) => format.number(x, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Whole dollars for the ICM table: `money(100773)` → «100 773 $» / "$100,773"; `diff` has a sign unless it rounds to zero. */
export function useMoney() {
  const format = useFormatter();
  const opts = { style: "currency", currency: "USD", maximumFractionDigits: 0 } as const;
  return {
    money: (x: number) => format.number(Math.round(x), opts),
    diff: (x: number) => format.number(Math.round(x) || 0, { ...opts, signDisplay: "exceptZero" }),
    /** A plain amount with thousands separators («182 400»), for the inputs. */
    amount: (x: number) => format.number(x, { maximumFractionDigits: 0 }),
  };
}
