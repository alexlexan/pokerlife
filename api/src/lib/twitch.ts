// api/src/lib/twitch.ts — Twitch Helix (app access token, client credentials)
/** Every Twitch/YouTube request gives up after 15 s: a hung socket must not stall the 3-minute checker. */
export const FETCH_TIMEOUT_MS = 15_000;

let cachedToken: string | null = null;
let tokenExpiry = 0;

export function twitchConfigured(): boolean {
  return !!process.env.TWITCH_CLIENT_ID && !!process.env.TWITCH_CLIENT_SECRET;
}

/** Tests only. */
export function resetTwitchToken() {
  cachedToken = null;
  tokenExpiry = 0;
}

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const clientId = process.env.TWITCH_CLIENT_ID!;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET!;

  const res = await fetch(
    `https://id.twitch.tv/oauth2/token?client_id=${clientId}&client_secret=${clientSecret}&grant_type=client_credentials`,
    { method: "POST", signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }
  );
  if (!res.ok) throw new Error(`Twitch token error: ${res.status}`);

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}

async function helix<T>(path: string): Promise<T> {
  if (!twitchConfigured()) throw new Error("Twitch is not configured (TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET)");
  const call = async () => fetch(`https://api.twitch.tv/helix/${path}`, {
    headers: { Authorization: `Bearer ${await getAccessToken()}`, "Client-Id": process.env.TWITCH_CLIENT_ID! },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  let res = await call();
  if (res.status === 401) {
    // the app token was revoked or expired early: fetch a new one and retry once
    resetTwitchToken();
    res = await call();
  }
  if (!res.ok) throw new Error(`Twitch ${path.split("?")[0]} API error: ${res.status}`);
  return (await res.json()) as T;
}

function batches<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export interface TwitchStreamStatus {
  channelId: string;
  isLive: boolean;
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
  startedAt: Date | null;
}

/** Live status per login (lowercase), 100 logins per Helix call. */
export async function checkTwitchLive(channelIds: string[]): Promise<TwitchStreamStatus[]> {
  if (!channelIds.length) return [];
  if (!twitchConfigured()) throw new Error("Twitch is not configured (TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET)");
  const results: TwitchStreamStatus[] = [];

  for (const batch of batches(channelIds, 100)) {
    const params = batch.map((id) => `user_login=${encodeURIComponent(id)}`).join("&");
    const data = await helix<{
      data: Array<{ user_login: string; title: string; viewer_count: number; thumbnail_url: string; started_at: string }>;
    }>(`streams?first=100&${params}`);

    const liveMap = new Map(data.data.map((s) => [s.user_login.toLowerCase(), s]));
    for (const channelId of batch) {
      const live = liveMap.get(channelId.toLowerCase());
      results.push({
        channelId,
        isLive: !!live,
        title: live?.title ?? null,
        viewerCount: live?.viewer_count ?? null,
        startedAt: live?.started_at ? new Date(live.started_at) : null,
        thumbnailUrl: live ? live.thumbnail_url.replace("{width}x{height}", "640x360").replace("{width}", "640").replace("{height}", "360") : null,
      });
    }
  }
  return results;
}

/** Display name + avatar per login (lowercase key), 100 logins per call. */
export async function twitchUsers(logins: string[]): Promise<Map<string, { displayName: string; avatarUrl: string | null }>> {
  const out = new Map<string, { displayName: string; avatarUrl: string | null }>();
  for (const batch of batches(logins, 100)) {
    const params = batch.map((l) => `login=${encodeURIComponent(l)}`).join("&");
    const data = await helix<{ data: Array<{ login: string; display_name: string; profile_image_url: string }> }>(`users?${params}`);
    for (const u of data.data) {
      out.set(u.login.toLowerCase(), { displayName: u.display_name, avatarUrl: u.profile_image_url || null });
    }
  }
  return out;
}
