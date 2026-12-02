// api/src/lib/channelUrl.ts — Twitch/YouTube channel links → registry keys (no DB)
export type StreamPlatform = "TWITCH" | "YOUTUBE";

export type ParsedChannel =
  | { platform: "TWITCH"; channelId: string }
  | { platform: "YOUTUBE"; channelId: string }
  | { platform: "YOUTUBE"; handle: string };

const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/i;
const YT_CHANNEL_ID = /^UC[\w-]+$/;
const YT_HANDLE = /^[\w.-]{3,30}$/;

/** twitch.tv/<path> pages that are not channels (twitch.tv/videos/123, /directory/…, /settings…). */
const TWITCH_RESERVED = new Set([
  "videos", "directory", "settings", "search", "p", "u", "downloads", "jobs", "turbo", "prime", "subscriptions",
  "inventory", "wallet", "friends", "messages", "popout", "moderator", "embed", "login", "signup", "logout",
  "drops", "store", "products", "payments", "broadcast", "dashboard", "following", "collections", "team",
  "user", "clip", "clips", "privacy", "legal", "about", "help", "bits", "redeem", "partners", "creatorcamp",
]);

const isTwitchLogin = (s: string) => TWITCH_LOGIN.test(s) && !TWITCH_RESERVED.has(s.toLowerCase());

/** The accepted forms, for 400 messages. */
export const CHANNEL_FORMAT_HINT = "use twitch.tv/<login> | youtube.com/@handle | youtube.com/channel/UC…";

/** Twitch / YouTube channel URL → platform + Twitch login (lowercase) | YouTube UC… id | YouTube @handle. */
export function parseChannelUrl(raw: string): ParsedChannel {
  const text = raw.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new Error(`not a URL: ${raw} (expected a Twitch or YouTube channel link)`);
  }
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, "");
  const parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);

  if (host === "twitch.tv") {
    const login = parts[0];
    if (!login || !isTwitchLogin(login)) throw new Error(`no Twitch channel in ${raw}`);
    return { platform: "TWITCH", channelId: login.toLowerCase() };
  }
  if (host === "youtube.com") {
    if (parts[0] === "channel" && parts[1] && YT_CHANNEL_ID.test(parts[1])) {
      return { platform: "YOUTUBE", channelId: parts[1] };
    }
    if (parts[0]?.startsWith("@") && YT_HANDLE.test(parts[0].slice(1))) {
      return { platform: "YOUTUBE", handle: parts[0].slice(1) };
    }
    throw new Error(`no YouTube channel in ${raw}: use youtube.com/@handle or youtube.com/channel/UC…`);
  }
  throw new Error(`${raw} is not a Twitch or YouTube channel link`);
}

/** Registry key for a YouTube channel added by @handle, until the checker resolves it to UC…. */
export function handleKey(handle: string): string {
  return `handle:${handle.toLowerCase()}`;
}

/** channelId stored for a parsed channel (handle → `handle:<handle>`). */
export function channelKey(p: ParsedChannel): string {
  return "handle" in p ? handleKey(p.handle) : p.channelId;
}

/**
 * A player's profile field (`twitchChannel` / `youtubeChannel`) → channel on that platform.
 * Accepts a channel URL, a bare Twitch login, a bare `UC…` id or `@handle`. null when empty or unusable.
 */
export function playerChannel(platform: StreamPlatform, value: string | null | undefined): ParsedChannel | null {
  const v = (value ?? "").trim();
  if (!v) return null;
  if (platform === "TWITCH" && isTwitchLogin(v)) return { platform, channelId: v.toLowerCase() };
  if (platform === "YOUTUBE" && YT_CHANNEL_ID.test(v)) return { platform, channelId: v };
  if (platform === "YOUTUBE" && v.startsWith("@") && YT_HANDLE.test(v.slice(1))) return { platform, handle: v.slice(1) };
  try {
    const p = parseChannelUrl(v);
    return p.platform === platform ? p : null;
  } catch {
    return null;
  }
}


const CHANNEL_FIELDS = [["twitchChannel", "TWITCH"], ["youtubeChannel", "YOUTUBE"]] as const;

/**
 * Player body check for `twitchChannel` / `youtubeChannel`: a blank string becomes null (clear);
 * any other value must be a channel `playerChannel` understands. Mutates `data`; returns the 400 message or null.
 */
export function checkChannelFields(data: Record<string, unknown>): string | null {
  for (const [field, platform] of CHANNEL_FIELDS) {
    const v = data[field];
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && !v.trim()) {
      data[field] = null;
      continue;
    }
    if (typeof v !== "string" || !playerChannel(platform, v)) return `${field}: ${CHANNEL_FORMAT_HINT}`;
    data[field] = v.trim();
  }
  return null;
}
