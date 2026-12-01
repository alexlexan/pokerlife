// api/src/lib/agentPlayers.ts
import { parseFields, oneOf } from "./fields";

export const PLAYER_FIELDS = {
  nameEn: "string",
  nameRu: "string",
  country: "string",
  flagEmoji: "string",
  city: "string",
  photoUrl: "string",
  bio: "string",
  bioRu: "string",
  aliases: "strings",
  region: oneOf(["CIS", "OTHER"] as const),
  isActive: "bool",
  lastActiveAt: "date",
  totalLive: "number",
  totalOnline: "number",
  bestCash: "number",
  titles: "int",
  hmAllTimeRank: "int",
  hmCountryRank: "int",
  gpiRank: "int",
  hendonmobId: "string",
  hendonmobUrl: "string",
  tgChannel: "string",
  twitchChannel: "string",
  youtubeChannel: "string",
} as const;

export function parsePlayerBody(body: Record<string, unknown>, mode: "create" | "update") {
  const r = parseFields(body, PLAYER_FIELDS, ["nameEn", "isActive"]);
  if ("error" in r) return r;
  if (mode === "create" && !r.data.nameEn) return { error: "nameEn is required" };
  return r;
}

export interface ResultInput {
  externalId: string | null;
  source: "HENDONMOB" | "MANUAL";
  position: number | null;
  prize: number | null;
  currency: string;
  date: Date | null;
  tournamentName: string;
  seriesName: string | null;
  country: string | null;
  eventSlug: string | null;
}

const RESULT_FIELDS = {
  externalId: "string",
  source: oneOf(["HENDONMOB", "MANUAL"] as const),
  position: "int",
  prize: "number",
  currency: "string",
  date: "date",
  tournamentName: "string",
  seriesName: "string",
  country: "string",
  eventSlug: "string",
} as const;

export function parseResults(raw: unknown): { results: ResultInput[] } | { error: string } {
  if (!Array.isArray(raw)) return { error: "results must be an array" };
  const results: ResultInput[] = [];
  for (let i = 0; i < raw.length; i++) {
    const r = parseFields((raw[i] ?? {}) as Record<string, unknown>, RESULT_FIELDS);
    if ("error" in r) return { error: `results[${i}].${r.error}` };
    const d = r.data as Partial<ResultInput>;
    if (!d.tournamentName) return { error: `results[${i}].tournamentName is required` };
    results.push({
      externalId: d.externalId ?? null,
      source: d.source ?? (d.externalId ? "HENDONMOB" : "MANUAL"),
      position: d.position ?? null,
      prize: d.prize ?? null,
      currency: d.currency ?? "USD",
      date: d.date ?? null,
      tournamentName: d.tournamentName,
      seriesName: d.seriesName ?? null,
      country: d.country ?? null,
      eventSlug: d.eventSlug ?? null,
    });
  }
  return { results };
}

/** Identity of a result without externalId: same day + same tournament + same place. */
export function manualResultKey(r: { date: Date | null; tournamentName: string | null; position: number | null }): string {
  const day = r.date ? r.date.toISOString().slice(0, 10) : "";
  const name = (r.tournamentName ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  return `${day}|${name}|${r.position ?? ""}`;
}

type Names = { nameEn: string; nameRu: string | null; aliases: string[] };

/** Aliases for the kept player after merging `removed` into it. */
export function mergeAliases(keep: Names, removed: Names): string[] {
  const own = new Set([keep.nameEn, keep.nameRu].filter(Boolean).map((s) => s!.toLowerCase()));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const a of [...keep.aliases, ...removed.aliases, removed.nameEn, removed.nameRu ?? ""]) {
    const key = a.toLowerCase();
    if (!a || own.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(a);
  }
  return out;
}
