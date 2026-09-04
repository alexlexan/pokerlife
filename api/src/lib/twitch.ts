let cachedToken: string | null = null;
let tokenExpiry = 0;

async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const clientId = process.env.TWITCH_CLIENT_ID!;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET!;

  const res = await fetch(
    `https://id.twitch.tv/oauth2/token?client_id=${clientId}&client_secret=${clientSecret}&grant_type=client_credentials`,
    { method: "POST" }
  );
  if (!res.ok) throw new Error(`Twitch token error: ${res.status}`);

  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = data.access_token;
  tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
  return cachedToken;
}

export interface TwitchStreamStatus {
  channelId: string;
  isLive: boolean;
  title: string | null;
  viewerCount: number | null;
  thumbnailUrl: string | null;
}

export async function checkTwitchLive(channelIds: string[]): Promise<TwitchStreamStatus[]> {
  if (!channelIds.length) return [];

  const clientId = process.env.TWITCH_CLIENT_ID;
  const clientSecret = process.env.TWITCH_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    console.warn("[twitch] TWITCH_CLIENT_ID or TWITCH_CLIENT_SECRET not set, skipping");
    return channelIds.map((id) => ({ channelId: id, isLive: false, title: null, viewerCount: null, thumbnailUrl: null }));
  }

  const token = await getAccessToken();
  const results: TwitchStreamStatus[] = [];

  // Twitch allows up to 100 per request
  for (let i = 0; i < channelIds.length; i += 100) {
    const batch = channelIds.slice(i, i + 100);
    const params = batch.map((id) => `user_login=${encodeURIComponent(id)}`).join("&");

    const res = await fetch(`https://api.twitch.tv/helix/streams?${params}`, {
      headers: { Authorization: `Bearer ${token}`, "Client-Id": clientId },
    });
    if (!res.ok) throw new Error(`Twitch streams API error: ${res.status}`);

    const data = (await res.json()) as {
      data: Array<{
        user_login: string;
        title: string;
        viewer_count: number;
        thumbnail_url: string;
      }>;
    };

    const liveMap = new Map(data.data.map((s) => [s.user_login.toLowerCase(), s]));

    for (const channelId of batch) {
      const live = liveMap.get(channelId.toLowerCase());
      results.push({
        channelId,
        isLive: !!live,
        title: live?.title ?? null,
        viewerCount: live?.viewer_count ?? null,
        thumbnailUrl: live
          ? live.thumbnail_url.replace("{width}", "640").replace("{height}", "360")
          : null,
      });
    }
  }

  return results;
}
