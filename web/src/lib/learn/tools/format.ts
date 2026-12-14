// web/src/lib/learn/tools/format.ts — percentages in the calculators, formatted for the locale («60,8 %» / "60.8%").
"use client";
import { useFormatter } from "next-intl";

/** A 0..1 share as a percentage with one decimal. */
export function usePct() {
  const format = useFormatter();
  return (x: number) => format.number(x, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
