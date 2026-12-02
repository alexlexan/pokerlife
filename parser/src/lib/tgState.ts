export const LEGACY_KEY = "tg_poll_state";
export const channelKey = (username: string) => `tg:${username.replace(/^@/, "").toLowerCase()}`;

interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

/** One-time move from the shared JSON map to per-channel keys (so commands and the poller never overwrite each other). */
export async function migrateLegacyState(store: Store): Promise<void> {
  const raw = await store.get(LEGACY_KEY);
  if (!raw || raw === '"migrated"') return;
  let map: Record<string, number> = {};
  try {
    map = JSON.parse(raw);
  } catch { /* unreadable → nothing to migrate */ }
  for (const [username, lastId] of Object.entries(map)) {
    const key = channelKey(username);
    if ((await store.get(key)) === null) await store.set(key, String(lastId));
  }
  await store.set(LEGACY_KEY, '"migrated"');
}
