// api/src/lib/festivalSkip.ts — series the owner removed from the calendar must not come back with the next run.
// The rule lives in coverage.md (e.g. cash-game-only festivals are not in the calendar); this is the server's guard,
// because an agent re-adding a removed series is exactly what happened (12.12: Batumi/Bellagio cash festivals came
// back from a stale «no schedule» list).

/** Config key: comma-separated slug stems (slug without the trailing edition `-YYYY-MM`). Written by `festivals remove --skip`. */
export const FESTIVAL_SKIP_KEY = "newsroom:festivals-skip";

/** `cash-game-festival-batumi-eclipse-2026-12` → `cash-game-festival-batumi-eclipse`: every edition of the series. */
export function festivalStem(slug: string): string {
  return slug.toLowerCase().replace(/-\d{4}-\d{2}[a-z]?$/, "");
}

export function parseSkipList(value: string | null | undefined): string[] {
  return (value ?? "").split(",").map((s) => s.trim()).filter((s) => s && s !== "none");
}

/** A cash-game-only festival by its name («Cash Game Festival», «Cash Series») — never in the calendar (coverage.md). */
export function isCashOnlyName(name: string | null | undefined): boolean {
  return /\bcash[\s-]*games?\s+(festival|series|week)\b|\bcash\s+(festival|series)\b/i.test(name ?? "");
}

/** Why a NEW festival may not be added, or null. Existing rows are not touched by this check. */
export function festivalSkipReason(slug: string, nameEn: string | null | undefined, skip: string[]): string | null {
  if (skip.includes(festivalStem(slug))) {
    return `series ${festivalStem(slug)} was removed by the owner (${FESTIVAL_SKIP_KEY}): it is not added again`;
  }
  if (isCashOnlyName(nameEn)) return `"${nameEn}" is a cash-game festival: the calendar is about tournaments (coverage.md)`;
  return null;
}
