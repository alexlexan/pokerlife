/**
 * Canonical form of a Telegram channel username as stored in Player.tgChannel / MediaSource.tgChannel
 * (unique, compared with plain `equals`): trimmed, lowercase, without the leading "@". Empty → null.
 */
export function normalizeTgChannel(raw: string): string | null {
  const v = raw.trim().replace(/^@+/, "").trim().toLowerCase();
  return v || null;
}

/** Normalizes `tgChannel` in a write payload when it is a string (null/absent are left alone). */
export function normalizeTgChannelField<T extends Record<string, unknown>>(data: T): T {
  if (typeof data.tgChannel !== "string") return data;
  return { ...data, tgChannel: normalizeTgChannel(data.tgChannel) };
}
