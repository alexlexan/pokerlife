// parser/src/newsroom/notFound.ts — names data-desk searched on Hendon Mob and did not find (stage players, step 9.0).
// Without this memory every run searched them again: «Gergo Nagy не найден на Hendon Mob» in 18 logs (5.12–12.12),
// while the stage added 1–4 of 20–90 names. The CLI keeps {key: {name, at}} in newsroom:players-not-found;
// `players not-found` lists names tried within NOT_FOUND_DAYS, `players not-found --add "<name>"` stamps one.
// Agents cannot write the key directly (guard.ts PROTECTED_STATE_KEYS).

export const NOT_FOUND_KEY = "newsroom:players-not-found";
/** A name is not searched again for this many days; after that one more try (the player may have a profile by then). */
export const NOT_FOUND_DAYS = 30;
const KEEP_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface NotFoundEntry { name: string; at: string }
export type NotFoundMap = Record<string, NotFoundEntry>;

/** Same person whatever the case, spacing or ё/е: «Gergo  Nagy» = «gergo nagy». */
export function nameKey(name: string): string {
  return name.normalize("NFKC").toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ").trim();
}

export function parseNotFound(raw: string | null): NotFoundMap {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: NotFoundMap = {};
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
      const name = (e as { name?: unknown })?.name;
      const at = (e as { at?: unknown })?.at;
      if (typeof name === "string" && typeof at === "string" && !Number.isNaN(Date.parse(at))) out[k] = { name, at };
    }
    return out;
  } catch {
    return {};
  }
}

/** Stamps `name` as not found now; drops entries older than KEEP_DAYS so the key does not grow forever. */
export function markNotFound(map: NotFoundMap, name: string, now: Date): NotFoundMap {
  const clean = name.replace(/\s+/g, " ").trim();
  if (!clean || clean.length > 120) throw new Error("name must be 1–120 characters");
  const out: NotFoundMap = {};
  for (const [k, e] of Object.entries(map)) if (now.getTime() - Date.parse(e.at) < KEEP_DAYS * DAY_MS) out[k] = e;
  out[nameKey(clean)] = { name: clean, at: now.toISOString() };
  return out;
}

/** Names tried within NOT_FOUND_DAYS — data-desk skips them and clears them from the cards' unknownPlayers. */
export function recentNotFound(map: NotFoundMap, now: Date): NotFoundEntry[] {
  return Object.values(map)
    .filter((e) => now.getTime() - Date.parse(e.at) < NOT_FOUND_DAYS * DAY_MS)
    .sort((a, b) => a.name.localeCompare(b.name));
}
