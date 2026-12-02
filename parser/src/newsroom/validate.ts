// parser/src/newsroom/validate.ts — input validation for what AI agents pass via --json
/* eslint-disable @typescript-eslint/no-explicit-any */
import { CATEGORIES, FLOWS, STATUSES } from "./card";
import type { CardInput, CardPatch } from "./cards";

const MAX_UNKNOWN = 20;
const START_STATUSES = ["draft", "found"];
const UPDATE_KEYS = [
  "title", "titleEn", "status", "category", "players", "mainPlayer", "festival", "priority", "source", "image",
  "reviewReason", "ru", "en", "sources", "media", "unknownPlayers",
];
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
  for (const k of ["titleEn", "mainPlayer", "festival", "reviewReason", "ru", "en"]) strOrNull(k);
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
    throw new Error("priority must be an integer from 1 to 5");
  }
  if (o.sources !== undefined && !(Array.isArray(o.sources) && o.sources.every(isHttp))) {
    throw new Error("sources must be an array of http(s) URLs, e.g. [\"https://site.com/article\"]");
  }
  if (o.unknownPlayers !== undefined) {
    const names = o.unknownPlayers;
    const ok = Array.isArray(names) && names.length <= MAX_UNKNOWN && names.every((n: unknown) =>
      typeof n === "string" && n.trim().length >= 2 && n.trim().length <= 80 && !/[\n\r]/.test(n));
    if (!ok) throw new Error(`unknownPlayers must be an array of up to ${MAX_UNKNOWN} player names (2–80 characters, one line each); [] clears it`);
    o.unknownPlayers = [...new Set(names.map((n: string) => n.trim()))];
  }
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
