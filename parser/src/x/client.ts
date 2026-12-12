// parser/src/x/client.ts — the two X API v2 calls the reader makes. Nothing here retries: a failed poll is simply
// repeated at the next interval, and a retry loop is how API bills grow.
import type { XMedia, XTweet } from "./tweet";

const BASE = "https://api.x.com/2";

export class XApiError extends Error {
  constructor(readonly status: number, message: string, readonly resetAt: Date | null = null) {
    super(message);
  }
}

export interface SearchParams {
  query: string;
  startTime: Date;
  endTime: Date;
  /** 10…100 (X refuses anything else) */
  maxResults: number;
  nextToken?: string;
}

export interface SearchPage {
  tweets: XTweet[];
  media: XMedia[];
  nextToken: string | null;
}

export interface XUser {
  id: string;
  username: string;
  profile_image_url?: string;
}

export interface XApi {
  searchRecent(p: SearchParams): Promise<SearchPage>;
  /** handles → ids (+ profile picture URL); unknown/suspended accounts are simply missing */
  usersByUsernames(handles: string[]): Promise<XUser[]>;
}

export function createXApi(bearer: string, fetchImpl: typeof fetch = fetch): XApi {
  async function get<T>(path: string, params: Record<string, string>): Promise<T> {
    const url = `${BASE}${path}?${new URLSearchParams(params)}`;
    const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${bearer}` }, signal: AbortSignal.timeout(30_000) });
    if (!res.ok) {
      const reset = res.headers.get("x-rate-limit-reset");
      const body = (await res.text().catch(() => "")).slice(0, 300);
      throw new XApiError(res.status, `X API ${path} → ${res.status} ${body}`, reset ? new Date(Number(reset) * 1000) : null);
    }
    return (await res.json()) as T;
  }

  return {
    async searchRecent(p) {
      const body = await get<{ data?: XTweet[]; includes?: { media?: XMedia[] }; meta?: { next_token?: string } }>(
        "/tweets/search/recent",
        {
          query: p.query,
          start_time: p.startTime.toISOString(),
          end_time: p.endTime.toISOString(),
          max_results: String(Math.min(100, Math.max(10, p.maxResults))),
          "tweet.fields": "created_at,author_id,entities,attachments,note_tweet",
          expansions: "attachments.media_keys",
          "media.fields": "type,url,variants,preview_image_url",
          ...(p.nextToken ? { next_token: p.nextToken } : {}),
        },
      );
      return { tweets: body.data ?? [], media: body.includes?.media ?? [], nextToken: body.meta?.next_token ?? null };
    },
    async usersByUsernames(handles) {
      if (!handles.length) return [];
      const body = await get<{ data?: XUser[] }>("/users/by", { usernames: handles.join(","), "user.fields": "profile_image_url" });
      return body.data ?? [];
    },
  };
}
