// api/src/lib/agentPlayers.ts
import { parseFields, oneOf } from "./fields";
import { checkChannelFields } from "./channelUrl";
import { normalizeTgChannelField } from "./tgChannel";
import { normalizeXHandleField } from "./xHandle";
import { toUsd } from "./fx";

export const PLAYER_FIELDS = {
  nameEn: "string",
  nameRu: "string",
  country: "string",
  flagEmoji: "string",
  city: "string",
  photoUrl: "mediaUrl",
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
  xHandle: "string",
} as const;

export function parsePlayerBody(body: Record<string, unknown>, mode: "create" | "update") {
  const r = parseFields(body, PLAYER_FIELDS, ["nameEn", "isActive"]);
  if ("error" in r) return r;
  if (mode === "create" && !r.data.nameEn) return { error: "nameEn is required" };
  const channelError = checkChannelFields(r.data as Record<string, unknown>);
  if (channelError) return { error: channelError };
  const x = normalizeXHandleField(r.data as Record<string, unknown>);
  if ("error" in x) return { error: x.error };
  return { data: normalizeTgChannelField(x.data as typeof r.data) };
}

/**
 * One incoming result. Only externalId, source and tournamentName are always set; every other field is
 * undefined when it was not sent (leave the stored value alone) and null when it was sent as null (clear).
 */
export interface ResultInput {
  externalId: string | null;
  source: "HENDONMOB" | "MANUAL";
  tournamentName: string;
  position?: number | null;
  prize?: number | null;
  currency?: string | null;
  date?: Date | null;
  online?: boolean;
  seriesName?: string | null;
  country?: string | null;
  /** undefined: keep the stored link; null: unlink; a slug: link to that event */
  eventSlug?: string | null;
}

const RESULT_FIELDS = {
  externalId: "string",
  source: oneOf(["HENDONMOB", "MANUAL"] as const),
  position: "int",
  prize: "number",
  currency: "currency",
  date: "date",
  tournamentName: "string",
  online: "bool",
  seriesName: "string",
  country: "string",
  eventSlug: "string",
} as const;

export function parseResults(raw: unknown): { results: ResultInput[] } | { error: string } {
  if (!Array.isArray(raw)) return { error: "results must be an array" };
  const results: ResultInput[] = [];
  for (let i = 0; i < raw.length; i++) {
    const r = parseFields((raw[i] ?? {}) as Record<string, unknown>, RESULT_FIELDS, ["online"]);
    if ("error" in r) return { error: `results[${i}].${r.error}` };
    const d = r.data as Partial<ResultInput>;
    if (!d.tournamentName) return { error: `results[${i}].tournamentName is required` };
    results.push({
      ...d,
      externalId: d.externalId ?? null,
      source: d.source ?? (d.externalId ? "HENDONMOB" : "MANUAL"),
      tournamentName: d.tournamentName,
    });
  }
  return { results };
}

/**
 * Columns to write for one result. `existing` null = a new row: currency defaults to USD, online to false,
 * eventId is resolved (null when no eventSlug). An update writes only what was sent: eventId only when eventSlug
 * was sent, prizeUsd only when prize or currency was sent (the other one taken from the stored row).
 * `eventIds` maps slug → id; the caller rejects unknown slugs before this.
 */
export function resultWriteData(
  r: ResultInput,
  existing: { prize: number | null; currency: string | null } | null,
  eventIds: Map<string, string>,
): Record<string, unknown> {
  const { eventSlug, ...rest } = r;
  const data: Record<string, unknown> = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
  if (!existing) {
    if (r.currency === undefined) data.currency = "USD";
    if (r.online === undefined) data.online = false;
  }
  if (!existing || eventSlug !== undefined) data.eventId = eventSlug ? eventIds.get(eventSlug) ?? null : null;
  if (!existing || r.prize !== undefined || r.currency !== undefined) {
    const prize = r.prize !== undefined ? r.prize : existing?.prize ?? null;
    const currency = r.currency !== undefined ? r.currency : existing ? existing.currency : "USD";
    data.prizeUsd = toUsd(prize, currency);
  }
  return data;
}

/** Identity of a result without externalId: same day + place + prize (rounded) + online flag. Names vary between sources. */
export function manualResultKey(r: { date?: Date | null; position?: number | null; prize?: number | null; online?: boolean }): string {
  const day = r.date ? r.date.toISOString().slice(0, 10) : "";
  const prize = r.prize == null ? "" : Math.round(r.prize);
  return `${day}|${r.position ?? ""}|${prize}|${r.online ? "online" : "live"}`;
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

export type ResultOp =
  | { kind: "create"; result: ResultInput }
  | { kind: "updateByExternalId"; externalId: string; result: ResultInput }
  | { kind: "updateById"; id: string; result: ResultInput };

/**
 * Plan a results batch. Tracks claimed manual rows and already-planned keys so that
 * identical manual results collapse, two HM results cannot adopt the same manual row,
 * and repeated externalIds collapse to one (last wins).
 */
export function planResults(
  results: ResultInput[],
  manual: { id: string; key: string }[],
  knownExternalIds: Set<string>,
): ResultOp[] {
  const lastByExternal = new Map<string, number>();
  results.forEach((r, i) => { if (r.externalId) lastByExternal.set(r.externalId, i); });

  const manualByKey = new Map(manual.map((m) => [m.key, m.id]));
  const claimed = new Set<string>();
  const plannedManual = new Set<string>();
  const ops: ResultOp[] = [];

  results.forEach((r, i) => {
    const key = manualResultKey(r);
    if (r.externalId) {
      if (lastByExternal.get(r.externalId) !== i) return;
      if (knownExternalIds.has(r.externalId)) {
        ops.push({ kind: "updateByExternalId", externalId: r.externalId, result: r });
        return;
      }
      const adopt = manualByKey.get(key);
      if (adopt && !claimed.has(adopt)) {
        claimed.add(adopt);
        ops.push({ kind: "updateById", id: adopt, result: r });
      } else {
        ops.push({ kind: "create", result: r });
      }
      return;
    }
    if (plannedManual.has(key)) return;
    plannedManual.add(key);
    const id = manualByKey.get(key);
    if (id && !claimed.has(id)) {
      claimed.add(id);
      ops.push({ kind: "updateById", id, result: r });
    } else {
      ops.push({ kind: "create", result: r });
    }
  });
  return ops;
}

/** Slug for a new player: wanted slug, or the first free `-N` suffix. */
export function chooseFreeSlug(wanted: string, taken: Set<string>): string {
  if (!taken.has(wanted)) return wanted;
  for (let i = 2; ; i++) if (!taken.has(`${wanted}-${i}`)) return `${wanted}-${i}`;
}

/** Can an incoming player (with hendonmobId) be written onto an existing slug match? */
export function canReuseBySlug(existingHmId: string | null, incomingHmId: string | null | undefined): boolean {
  return existingHmId == null || existingHmId === incomingHmId;
}

export const MERGE_SCALARS = [
  "nameRu", "country", "flagEmoji", "city", "bio", "bioRu", "region", "lastActiveAt", "totalLive",
  "totalOnline", "bestCash", "titles", "hmAllTimeRank", "hmCountryRank", "gpiRank", "hendonmobId",
  "hendonmobUrl", "twitchChannel", "youtubeChannel", "photoUrl", "tgChannel", "xHandle",
] as const;

/** For each nullable scalar: keep's value, else removed's. */
export function mergeScalars(keep: Record<string, unknown>, removed: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of MERGE_SCALARS) out[f] = keep[f] ?? removed[f] ?? null;
  return out;
}

/** Where-clause for moving a channel's posts from the previous owner. */
export function movePostsWhere(tgChannelId: string, prev: { playerId?: string | null; mediaSourceId?: string | null }) {
  const or: ({ playerId: string } | { mediaSourceId: string })[] = [];
  if (prev.playerId) or.push({ playerId: prev.playerId });
  if (prev.mediaSourceId) or.push({ mediaSourceId: prev.mediaSourceId });
  return or.length ? { tgChannelId, OR: or } : null;
}
