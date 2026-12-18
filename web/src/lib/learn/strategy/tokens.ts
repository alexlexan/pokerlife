// web/src/lib/learn/strategy/tokens.ts — {{open:100:BTN}} → «46%», {{raise:100:BTN}} → «2,5 бб» / «2.5bb».
// Double braces never clash with inline cards ({Ah}) in splitRich. Unknown token → throw (the content test fails).
import { POSITIONS, STACKS, type Position, type Stack } from "@/lib/learn/ranges/model";
import type { Locale } from "@/lib/seo";
import { openShare, raiseTo } from "./chart-facts";

const TOKEN = /\{\{([^}]*)\}\}/g;

const num = (n: number, locale: Locale) => (locale === "ru" ? String(n).replace(".", ",") : String(n));

function value(body: string, locale: Locale): string {
  const parts = body.split(":");
  const [kind, stackRaw, hero] = parts;
  const stack = Number(stackRaw) as Stack;
  if (parts.length !== 3 || !STACKS.includes(stack) || !POSITIONS.includes(hero as Position)) throw new Error(`bad token {{${body}}}`);
  const pos = hero as Position;
  if (kind === "open") return `${openShare(stack, pos)}%`;
  if (kind === "raise") return `${num(raiseTo(stack, pos), locale)}${locale === "ru" ? " бб" : "bb"}`;
  throw new Error(`bad token {{${body}}}`);
}

export const resolveTokens = (s: string, locale: Locale) => s.replace(TOKEN, (_, body: string) => value(body, locale));

export const tokensIn = (s: string) => [...s.matchAll(TOKEN)].map((m) => m[0]);

/** A deep copy of `x` with `f` applied to every string. */
export function mapStrings<T>(x: T, f: (s: string) => string): T {
  if (typeof x === "string") return f(x) as T;
  if (Array.isArray(x)) return x.map((v) => mapStrings(v, f)) as T;
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, mapStrings(v, f)])) as T;
  return x;
}
