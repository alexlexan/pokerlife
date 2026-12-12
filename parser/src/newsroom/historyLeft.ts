// parser/src/newsroom/historyLeft.ts — players whose Hendon Mob results history is only partly loaded.
// A history is read in ~1000-character chunks (hendonmob-db.md), so a new player (data-desk step 10) or a big online
// history (1,000+ rows) is often cut short — 12.12: Ausmus 28 of 74, Cowen 1 of 1,069 online. Nothing remembered
// that, so nobody loaded the rest. The CLI keeps {slug: {note, at}} in newsroom:hm-history-left; the stats session
// (data-desk step 6a) loads a few per run and clears them. Agents cannot write the key directly (guard.ts).

export const HISTORY_LEFT_KEY = "newsroom:hm-history-left";

export interface HistoryLeftEntry { note: string; at: string }
export type HistoryLeftMap = Record<string, HistoryLeftEntry>;

export function parseHistoryLeft(raw: string | null): HistoryLeftMap {
  if (!raw) return {};
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: HistoryLeftMap = {};
    for (const [k, e] of Object.entries(v as Record<string, unknown>)) {
      const note = (e as { note?: unknown })?.note;
      const at = (e as { at?: unknown })?.at;
      if (typeof note === "string" && typeof at === "string" && !Number.isNaN(Date.parse(at))) out[k] = { note, at };
    }
    return out;
  } catch {
    return {};
  }
}

const NOTE_MAX = 500;

/**
 * Records what is still missing for `slug`; drops slugs that left the index. By default the note is ADDED to the
 * player's earlier one (a gap found later must not erase an older gap); `replace` — the whole list of what is left
 * (step 8а after loading part of it).
 */
export function markHistoryLeft(
  map: HistoryLeftMap, slug: string, note: string, now: Date, indexSlugs?: string[], opts: { replace?: boolean } = {},
): HistoryLeftMap {
  const add = note.replace(/\s+/g, " ").trim();
  if (!add) throw new Error("--note must say what is still missing, e.g. «online: всё; live: до 2026-03-12»");
  const old = opts.replace ? "" : map[slug]?.note ?? "";
  const parts = [...old.split("; "), ...add.split("; ")].map((x) => x.trim()).filter(Boolean);
  const clean = [...new Set(parts)].join("; ");
  if (clean.length > NOTE_MAX) throw new Error(`the note would be over ${NOTE_MAX} characters: write the whole list shorter with --replace`);
  const keep = indexSlugs ? new Set([...indexSlugs, slug]) : undefined;
  const out: HistoryLeftMap = {};
  for (const [k, e] of Object.entries(map)) if (!keep || keep.has(k)) out[k] = e;
  out[slug] = { note: clean, at: now.toISOString() };
  return out;
}

export function clearHistoryLeft(map: HistoryLeftMap, slug: string): HistoryLeftMap {
  const out = { ...map };
  delete out[slug];
  return out;
}

/** Oldest first: the player who has waited longest is loaded first. */
export function historyLeftList(map: HistoryLeftMap): Array<{ slug: string } & HistoryLeftEntry> {
  return Object.entries(map)
    .map(([slug, e]) => ({ slug, ...e }))
    .sort((a, b) => a.at.localeCompare(b.at) || a.slug.localeCompare(b.slug));
}
