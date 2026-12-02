// api/src/lib/youtube.ts — YouTube liveness without search: channel RSS → latest video ids → videos.list
import { FETCH_TIMEOUT_MS } from "./twitch";

const API = "https://www.googleapis.com/youtube/v3";

export function youtubeConfigured(): boolean {
  return !!process.env.YOUTUBE_API_KEY;
}

async function api<T>(path: string, params: Record<string, string>): Promise<T> {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error("YouTube is not configured (YOUTUBE_API_KEY)");
  const qs = new URLSearchParams({ ...params, key });
  const res = await fetch(`${API}/${path}?${qs}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`YouTube ${path} API error: ${res.status}`);
  return (await res.json()) as T;
}

interface Thumbs { high?: { url: string }; medium?: { url: string }; default?: { url: string } }
const thumb = (t: Thumbs | undefined) => t?.high?.url ?? t?.medium?.url ?? t?.default?.url ?? null;

export interface YoutubeChannelInfo {
  channelId: string;
  title: string;
  avatarUrl: string | null;
  /** snippet.customUrl without "@" (the channel's handle), when it has one */
  handle: string | null;
}

type ChannelItem = { id: string; snippet: { title: string; customUrl?: string; thumbnails?: Thumbs } };
const toInfo = (c: ChannelItem): YoutubeChannelInfo => ({
  channelId: c.id,
  title: c.snippet.title,
  avatarUrl: thumb(c.snippet.thumbnails),
  handle: c.snippet.customUrl?.replace(/^@/, "") || null,
});

/**
 * @handle → channel (channels.list forHandle: 1 quota unit per handle).
 * Per handle: info when found, `null` when YouTube has no such handle; left out when the request failed
 * (network, quota) — the caller retries those next run.
 */
export async function resolveHandles(
  handles: string[],
  warn: (msg: string) => void = console.warn,
): Promise<Record<string, YoutubeChannelInfo | null>> {
  const out: Record<string, YoutubeChannelInfo | null> = {};
  for (const h of handles) {
    try {
      const data = await api<{ items?: ChannelItem[] }>("channels", { part: "id,snippet", forHandle: `@${h}` });
      const c = data.items?.[0];
      out[h] = c ? toInfo(c) : null;
    } catch (e) {
      warn(`[streams] youtube: resolving @${h} failed: ${(e as Error).message}`);
    }
  }
  return out;
}

/** Title, avatar and handle (snippet.customUrl) by UC… id, 50 per call (1 unit per call). */
export async function channelsById(ids: string[]): Promise<{ channels: Map<string, YoutubeChannelInfo>; units: number }> {
  const channels = new Map<string, YoutubeChannelInfo>();
  let units = 0;
  for (let i = 0; i < ids.length; i += 50) {
    // part=snippet carries snippet.customUrl
    const data = await api<{ items?: ChannelItem[] }>("channels", { part: "snippet", id: ids.slice(i, i + 50).join(","), maxResults: "50" });
    units++;
    for (const c of data.items ?? []) channels.set(c.id, toInfo(c));
  }
  return { channels, units };
}

/** How many of a channel's latest RSS entries are checked for a live broadcast. */
export const FEED_ENTRIES = 10;

/** `<yt:videoId>` of the first `n` entries (newest first) of a channel's RSS feed. */
export function parseFeedVideoIds(xml: string, n = FEED_ENTRIES): string[] {
  return [...xml.matchAll(/<yt:videoId>([\w-]+)<\/yt:videoId>/g)].slice(0, n).map((m) => m[1]);
}

/** Latest video ids of a channel from its public RSS feed (no quota). */
export async function latestVideoIds(channelId: string): Promise<string[]> {
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`YouTube RSS ${channelId}: ${res.status}`);
  return parseFeedVideoIds(await res.text());
}

export interface YoutubeVideoStatus {
  videoId: string;
  channelId: string;
  status: "live" | "upcoming" | "none";
  title: string;
  viewerCount: number | null;
  startedAt: Date | null;
  thumbnailUrl: string | null;
}

/** videos.list for ≤50 ids per call (1 quota unit per call). live = snippet.liveBroadcastContent === "live". */
export async function liveStatus(videoIds: string[]): Promise<{ videos: Map<string, YoutubeVideoStatus>; units: number }> {
  const videos = new Map<string, YoutubeVideoStatus>();
  let units = 0;
  for (let i = 0; i < videoIds.length; i += 50) {
    const data = await api<{
      items?: Array<{
        id: string;
        snippet: { channelId: string; title: string; liveBroadcastContent: string; thumbnails?: Thumbs };
        liveStreamingDetails?: { actualStartTime?: string; concurrentViewers?: string };
      }>;
    }>("videos", { part: "snippet,liveStreamingDetails", id: videoIds.slice(i, i + 50).join(","), maxResults: "50" });
    units++;
    for (const v of data.items ?? []) {
      const c = v.snippet.liveBroadcastContent;
      const d = v.liveStreamingDetails;
      videos.set(v.id, {
        videoId: v.id,
        channelId: v.snippet.channelId,
        status: c === "live" || c === "upcoming" ? c : "none",
        title: v.snippet.title,
        viewerCount: d?.concurrentViewers != null ? Number(d.concurrentViewers) : null,
        startedAt: d?.actualStartTime ? new Date(d.actualStartTime) : null,
        thumbnailUrl: thumb(v.snippet.thumbnails),
      });
    }
  }
  return { videos, units };
}
