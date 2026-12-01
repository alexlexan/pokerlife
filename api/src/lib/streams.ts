// api/src/lib/streams.ts — stream registry helpers (pure)
import { slugify } from "./slug";

export type StreamPlatform = "TWITCH" | "YOUTUBE";

export type ParsedChannel =
  | { platform: "TWITCH"; channelId: string }
  | { platform: "YOUTUBE"; channelId: string }
  | { platform: "YOUTUBE"; handle: string };

const TWITCH_LOGIN = /^[a-z0-9_]{3,25}$/i;
const YT_CHANNEL_ID = /^UC[\w-]+$/;
const YT_HANDLE = /^[\w.-]{3,30}$/;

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
    if (!login || !TWITCH_LOGIN.test(login)) throw new Error(`no Twitch channel in ${raw}`);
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

/** URL slug: `<platform>-<name>`, latin. */
export function streamSlug(platform: StreamPlatform, name: string): string {
  return slugify(`${platform.toLowerCase()} ${name}`);
}
