const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;

const headers = {
  "Content-Type": "application/json",
  "x-sync-secret": SYNC_SECRET,
};

export async function getConfig(key: string): Promise<string | null> {
  const res = await fetch(`${API_URL}/config/${key}`, { headers });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`getConfig(${key}) failed: ${res.status}`);
  const data = await res.json() as { key: string; value: string };
  return data.value;
}

export async function setConfig(key: string, value: string): Promise<void> {
  const res = await fetch(`${API_URL}/config/${key}`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ value }),
  });
  if (!res.ok) throw new Error(`setConfig(${key}) failed: ${res.status}`);
}

export interface TgChannel {
  username: string;
  playerSlug: string;
}

export async function getTgChannels(): Promise<TgChannel[]> {
  const res = await fetch(`${API_URL}/players/tg-channels`, { headers });
  if (!res.ok) throw new Error(`getTgChannels failed: ${res.status}`);
  return res.json() as Promise<TgChannel[]>;
}

export interface MediaChannel {
  username: string;
  mediaSourceSlug: string;
}

export async function getMediaChannels(): Promise<MediaChannel[]> {
  const res = await fetch(`${API_URL}/players/media-channels`, { headers });
  if (!res.ok) throw new Error(`getMediaChannels failed: ${res.status}`);
  return res.json() as Promise<MediaChannel[]>;
}

export interface XAccountEntry {
  handle: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
  needsAvatar?: boolean;
}

/** Sets a media source's avatar unless it already has one (POST /players/x-accounts/avatar). */
export async function setXSourceAvatar(mediaSourceSlug: string, avatarUrl: string): Promise<void> {
  const res = await fetch(`${API_URL}/players/x-accounts/avatar`, {
    method: "POST",
    headers,
    body: JSON.stringify({ mediaSourceSlug, avatarUrl }),
  });
  if (!res.ok) throw new Error(`setXSourceAvatar(${mediaSourceSlug}) failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
}

/** Players with an X handle first, then active media sources with one (GET /players/x-accounts). */
export async function getXAccounts(): Promise<XAccountEntry[]> {
  const res = await fetch(`${API_URL}/players/x-accounts`, { headers });
  if (!res.ok) throw new Error(`getXAccounts failed: ${res.status}`);
  return res.json() as Promise<XAccountEntry[]>;
}
