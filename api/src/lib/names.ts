// api/src/lib/names.ts — the name dictionary: Cyrillic forms of people → their Latin spelling.
// Pure helpers for /agent/names (routes/agent/names.ts): normalization, body parsing and lookup over the players base
// (nameRu/aliases/nameEn) plus the PersonName table.

export const PERSON_KINDS = ["PLAYER", "COMMENTATOR", "STREAMER", "OTHER"] as const;
export const CONFIDENCES = ["VERIFIED", "TRANSLITERATED"] as const;
export type PersonKind = (typeof PERSON_KINDS)[number];
export type Confidence = (typeof CONFIDENCES)[number];
/** `source` of an entry the agents transliterated themselves (newsroom/guides/glossary.md scheme). */
export const TRANSLIT_SOURCE = "transliteration";

const CYRILLIC = /\p{Script=Cyrillic}/u;
const LATIN = /\p{Script=Latin}/u;
const MAX_NAME = 80;
const MAX_ALIASES = 10;
export const MAX_FIND = 50;

/** Lowercase, ё→е, punctuation/quotes/hyphens → one space: «Жан-Пьер  Ёлкин» → "жан пьер елкин". */
export function normName(s: string): string {
  return s.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
const tokens = (s: string) => normName(s).split(" ").filter(Boolean);
const sameTokens = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join(" ") === [...b].sort().join(" ");

/** One person the lookup can resolve to: a player of the base or a dictionary entry. */
export interface NameEntry {
  en: string;
  ru: string | null;
  /** every form the person is recognized by (Cyrillic forms, for players also nameEn and Latin aliases) */
  forms: string[];
  from: "players" | "names";
  kind: string;
  source: string;
  confidence: "verified" | "transliterated";
  playerSlug: string | null;
  hendonmobId: string | null;
}

export type FindResult =
  | ({ query: string; found: true; via: "exact" | "surname" } & Omit<NameEntry, "forms">)
  | { query: string; found: false; ambiguous?: { en: string; ru: string | null; from: string; playerSlug: string | null }[] };

/** Players first: on a tie the base wins over the dictionary. */
function distinctPeople(hits: NameEntry[]): NameEntry[] {
  const byEn = new Map<string, NameEntry>();
  for (const h of [...hits].sort((a, b) => (a.from === b.from ? 0 : a.from === "players" ? -1 : 1))) {
    const k = normName(h.en);
    if (!byEn.has(k)) byEn.set(k, h);
  }
  return [...byEn.values()];
}

function answer(query: string, hits: NameEntry[], via: "exact" | "surname"): FindResult | null {
  const people = distinctPeople(hits);
  if (!people.length) return null;
  if (people.length > 1) {
    return { query, found: false, ambiguous: people.map((p) => ({ en: p.en, ru: p.ru, from: p.from, playerSlug: p.playerSlug })) };
  }
  const { forms: _forms, ...rest } = people[0]; // eslint-disable-line @typescript-eslint/no-unused-vars
  return { query, found: true, via, ...rest };
}

/**
 * Resolves one name: exact form (case-, ё/е- and word-order-insensitive) → else the surname alone, only when exactly one
 * person carries it (a one-word query vs the last word of full forms; a full query vs a one-word form = its last word).
 * Several people → not found, with `ambiguous` candidates: the caller must not guess.
 */
export function findName(query: string, entries: NameEntry[]): FindResult {
  const q = tokens(query);
  if (!q.length) return { query, found: false };
  const exact = entries.filter((e) => e.forms.some((f) => sameTokens(tokens(f), q)));
  const byExact = answer(query, exact, "exact");
  if (byExact) return byExact;
  const surname = q[q.length - 1];
  const bySurname = entries.filter((e) => e.forms.some((f) => {
    const t = tokens(f);
    return q.length === 1 ? t.length > 1 && t[t.length - 1] === surname : t.length === 1 && t[0] === surname;
  }));
  return answer(query, bySurname, "surname") ?? { query, found: false };
}

export interface PlayerRow { slug: string; nameEn: string; nameRu: string | null; aliases: string[]; hendonmobId: string | null }
export interface PersonNameRow {
  ru: string; aliases: string[]; en: string; kind: string; source: string; confidence: string;
  hendonmobId: string | null; player: { slug: string } | null;
}

export function entriesFrom(players: PlayerRow[], names: PersonNameRow[]): NameEntry[] {
  return [
    ...players.map((p): NameEntry => ({
      en: p.nameEn, ru: p.nameRu, forms: [p.nameEn, ...(p.nameRu ? [p.nameRu] : []), ...p.aliases], from: "players",
      kind: "player", source: "players index", confidence: "verified", playerSlug: p.slug, hendonmobId: p.hendonmobId,
    })),
    ...names.map((n): NameEntry => ({
      en: n.en, ru: n.ru, forms: [n.ru, ...n.aliases], from: "names", kind: n.kind.toLowerCase(), source: n.source,
      confidence: n.confidence === "VERIFIED" ? "verified" : "transliterated",
      playerSlug: n.player?.slug ?? null, hendonmobId: n.hendonmobId,
    })),
  ];
}

export interface NameBody {
  ru: string;
  ruKey: string;
  aliases: string[];
  en: string;
  kind: PersonKind;
  source: string;
  confidence: Confidence;
  hendonmobId?: string | null;
  playerSlug?: string | null;
  replace: boolean;
}

const isHttp = (v: string) => {
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};
const oneLine = (v: unknown): v is string => typeof v === "string" && v.trim().length >= 2 && v.trim().length <= MAX_NAME && !/[\n\r]/.test(v);

/** Validates `names add` JSON: {ru, en, kind, source, confidence, aliases?, hendonmobId?, playerSlug?, replace?}. */
export function parseNameBody(body: Record<string, unknown>): NameBody | { error: string } {
  const allowed = ["ru", "en", "kind", "source", "confidence", "aliases", "hendonmobId", "playerSlug", "replace"];
  const extra = Object.keys(body).find((k) => !allowed.includes(k));
  if (extra) return { error: `unknown key "${extra}"; allowed keys: ${allowed.join(", ")}` };
  if (!oneLine(body.ru) || !CYRILLIC.test(body.ru)) return { error: `ru must be the name in Cyrillic as written in our text (2–${MAX_NAME} characters, one line)` };
  if (!oneLine(body.en) || !LATIN.test(body.en) || CYRILLIC.test(body.en)) return { error: `en must be the Latin spelling (2–${MAX_NAME} characters, no Cyrillic)` };
  const kind = typeof body.kind === "string" ? body.kind.toUpperCase() : "";
  if (!(PERSON_KINDS as readonly string[]).includes(kind)) return { error: `kind must be one of: ${PERSON_KINDS.map((k) => k.toLowerCase()).join(", ")}` };
  const confidence = typeof body.confidence === "string" ? body.confidence.toUpperCase() : "";
  if (!(CONFIDENCES as readonly string[]).includes(confidence)) return { error: `confidence must be one of: ${CONFIDENCES.map((k) => k.toLowerCase()).join(", ")}` };
  const source = typeof body.source === "string" ? body.source.trim() : "";
  if (confidence === "TRANSLITERATED" && source !== TRANSLIT_SOURCE) {
    return { error: `a transliterated name has source "${TRANSLIT_SOURCE}"` };
  }
  if (confidence === "VERIFIED" && !isHttp(source)) {
    return { error: "a verified name needs source = the http(s) URL where this spelling is written (Hendon Mob profile, article, the person's channel/site)" };
  }
  const aliases = body.aliases ?? [];
  if (!Array.isArray(aliases) || aliases.length > MAX_ALIASES || !aliases.every((a) => oneLine(a) && CYRILLIC.test(a))) {
    return { error: `aliases must be up to ${MAX_ALIASES} other Cyrillic forms (surname, declensions), one line each` };
  }
  const hm = body.hendonmobId;
  if (hm !== undefined && hm !== null && !(typeof hm === "string" && /^\d{1,12}$/.test(hm))) {
    return { error: "hendonmobId must be the numeric id from the Hendon Mob profile URL, as a string" };
  }
  const slug = body.playerSlug;
  if (slug !== undefined && slug !== null && !(typeof slug === "string" && slug)) return { error: "playerSlug must be a player slug or null" };
  if (body.replace !== undefined && typeof body.replace !== "boolean") return { error: "replace must be a boolean" };
  const ru = body.ru.trim();
  return {
    ru, ruKey: normName(ru), en: body.en.trim(), kind: kind as PersonKind, source, confidence: confidence as Confidence,
    aliases: [...new Set(aliases.map((a: string) => a.trim()))].filter((a) => normName(a) !== normName(ru)),
    hendonmobId: hm as string | null | undefined, playerSlug: slug as string | null | undefined, replace: body.replace === true,
  };
}

/** What `names add` does with an entry already stored under the same Cyrillic form. */
export function mergeDecision(
  existing: { en: string; confidence: string },
  next: { en: string; confidence: Confidence; replace: boolean },
): "update" | "keep" | "conflict" {
  if (existing.confidence === "VERIFIED" && next.confidence === "TRANSLITERATED") return "keep"; // never downgrade
  if (existing.confidence === "VERIFIED" && normName(existing.en) !== normName(next.en) && !next.replace) return "conflict";
  return "update";
}
