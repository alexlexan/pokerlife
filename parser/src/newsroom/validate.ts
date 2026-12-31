// parser/src/newsroom/validate.ts — input validation for what AI agents pass via --json
/* eslint-disable @typescript-eslint/no-explicit-any */
import { CATEGORIES, FLOWS, HEADLINES, STATUSES } from "./card";
import type { CardInput, CardPatch } from "./cards";

const MAX_UNKNOWN = 20;
const START_STATUSES = ["draft", "found"];
const UPDATE_KEYS = [
  "title", "titleEn", "brief", "briefEn", "status", "category", "players", "mainPlayer", "festival", "priority", "source", "image",
  "reviewReason", "ru", "en", "sources", "media", "unknownPlayers", "headline", "mediaHiddenEn", "hideEn",
];
/** A chosen TG headline: short enough for a feed card (newsroom/guides/tg-titles.md). */
export const TG_TITLE_MAX = 70;
/** Same limit as the API's BRIEF_MAX (api/src/lib/agentPost.ts). */
export const BRIEF_MAX = 300;
const CREATE_KEYS = [...UPDATE_KEYS, "flow"];
const FORBIDDEN_HINT: Record<string, string> = {
  attempts: "is managed by the status rules",
  lockedBy: "is managed by `cards claim`",
  lockedAt: "is managed by `cards claim`",
  postSlug: "is set only by `cards publish`",
  statusChangedAt: "is set when the status changes",
  claims: "is counted by `cards claim`",
  flow: "cannot be changed after creation",
};

const isHttp = (v: unknown) => {
  if (typeof v !== "string") return false;
  try {
    const u = new URL(v);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
};
const list = (a: readonly string[]) => a.join(", ");

function checkObject(input: unknown, allowed: string[]): Record<string, any> {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error(`--json must be a JSON object; allowed keys: ${list(allowed)}`);
  }
  for (const k of Object.keys(input)) {
    if (allowed.includes(k)) continue;
    const why = FORBIDDEN_HINT[k] ? ` (${FORBIDDEN_HINT[k]})` : "";
    throw new Error(`unknown key "${k}"${why}; allowed keys: ${list(allowed)}`);
  }
  return input as Record<string, any>;
}

function checkFields(o: Record<string, any>) {
  const strOrNull = (k: string) => {
    if (o[k] !== undefined && o[k] !== null && typeof o[k] !== "string") throw new Error(`${k} must be a string or null`);
  };
  for (const k of ["titleEn", "brief", "briefEn", "mainPlayer", "festival", "reviewReason", "ru", "en"]) strOrNull(k);
  for (const k of ["brief", "briefEn"]) {
    if (typeof o[k] !== "string") continue;
    o[k] = o[k].trim();
    if (o[k].length > BRIEF_MAX) throw new Error(`${k} must be at most ${BRIEF_MAX} characters (got ${o[k].length}); shorten it`);
    if (/\n/.test(o[k])) throw new Error(`${k} is one paragraph, without line breaks`);
  }
  for (const k of ["source", "image"]) {
    strOrNull(k);
    if (typeof o[k] === "string" && !isHttp(o[k])) throw new Error(`${k} must be an http(s) URL or null`);
  }
  if (o.title !== undefined && (typeof o.title !== "string" || !o.title.trim())) throw new Error("title must be a non-empty string");
  if (o.status === "published") throw new Error("status published is set only by `cards publish <id>`");
  if (o.status !== undefined && !(STATUSES as readonly string[]).includes(o.status)) {
    throw new Error(`status must be one of: ${list(STATUSES)}`);
  }
  if (o.category !== undefined && o.category !== null && !(CATEGORIES as readonly string[]).includes(o.category)) {
    throw new Error(`category must be one of: ${list(CATEGORIES)} (or null)`);
  }
  if (o.players !== undefined && !(Array.isArray(o.players) && o.players.every((p: unknown) => typeof p === "string" && p))) {
    throw new Error("players must be an array of player slugs (strings)");
  }
  if (o.priority !== undefined && o.priority !== null && !(Number.isInteger(o.priority) && o.priority >= 1 && o.priority <= 5)) {
    throw new Error("priority must be an integer from 1 (most important) to 5 (least important)");
  }
  if (o.sources !== undefined && !(Array.isArray(o.sources) && o.sources.every(isHttp))) {
    throw new Error("sources must be an array of http(s) URLs, e.g. [\"https://site.com/article\"]");
  }
  if (o.headline !== undefined) {
    if (o.headline !== null && !(HEADLINES as readonly string[]).includes(o.headline)) {
      throw new Error(`headline must be one of: ${list(HEADLINES)} (or null = not decided)`);
    }
    if (o.headline === "title") {
      const given = (["title", "titleEn"] as const).filter((k) => typeof o[k] === "string" && o[k].trim());
      if (!given.length) {
        throw new Error('headline "title" needs the chosen headline in the same update: "title" (RU post) or "titleEn" (EN post) — the card title is only an auto excerpt');
      }
      for (const k of given) {
        o[k] = o[k].trim();
        if (o[k].length > TG_TITLE_MAX) throw new Error(`a TG headline must be at most ${TG_TITLE_MAX} characters (${k} has ${o[k].length}); shorten it or choose headline "none"`);
        if (/\n/.test(o[k])) throw new Error(`a TG headline is one line (${k})`);
      }
    }
    if (o.headline === "none") {
      if (o.title !== undefined) throw new Error('headline "none" keeps the card title as is: do not pass "title"');
      if (typeof o.titleEn === "string") throw new Error('headline "none" has no titleEn');
      o.titleEn = null; // a headline chosen earlier is dropped with its translation
    }
  }
  if (o.unknownPlayers !== undefined) {
    const names = o.unknownPlayers;
    const ok = Array.isArray(names) && names.length <= MAX_UNKNOWN && names.every((n: unknown) =>
      typeof n === "string" && n.trim().length >= 2 && n.trim().length <= 80 && !/[\n\r]/.test(n));
    if (!ok) throw new Error(`unknownPlayers must be an array of up to ${MAX_UNKNOWN} player names (2–80 characters, one line each); [] clears it`);
    o.unknownPlayers = [...new Set(names.map((n: string) => n.trim()))];
  }
  if (o.mediaHiddenEn !== undefined) {
    if (!(Array.isArray(o.mediaHiddenEn) && o.mediaHiddenEn.every(isHttp))) {
      throw new Error("mediaHiddenEn must be an array of the card's image URLs with Russian text ([] = checked, none hidden)");
    }
    o.mediaHiddenEn = [...new Set(o.mediaHiddenEn)];
  }
  if (o.hideEn !== undefined && typeof o.hideEn !== "boolean") throw new Error("hideEn must be true or false");
  if (o.media !== undefined) {
    const ok = Array.isArray(o.media) && o.media.every((m: any) =>
      m && typeof m === "object" && isHttp(m.url) && (m.credit === undefined || typeof m.credit === "string"));
    if (!ok) throw new Error("media must be an array of {url: http(s) URL, credit?: string}");
  }
}

export function validateCreate(input: unknown): CardInput {
  const o = checkObject(input, CREATE_KEYS);
  if (typeof o.title !== "string" || !o.title.trim()) throw new Error("title is required (non-empty string)");
  if (!(FLOWS as readonly string[]).includes(o.flow)) throw new Error(`flow is required, one of: ${list(FLOWS)}`);
  if (!START_STATUSES.includes(o.status)) throw new Error(`a new card must start with status ${list(START_STATUSES)}`);
  checkFields(o);
  return o as CardInput;
}

export function validateUpdate(input: unknown): CardPatch {
  const o = checkObject(input, UPDATE_KEYS);
  checkFields(o);
  return o as CardPatch;
}
