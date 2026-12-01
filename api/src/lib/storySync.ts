import { normalizeTgChannel } from "./tgChannel";

export interface StorySyncInput {
  tgMessageId: string;
  /** Canonical channel username (see normalizeTgChannel), as stored in Player.tgChannel. */
  tgChannelUsername: string;
  s3Url: string;
  duration: number | null;
  date: Date;
}

/**
 * Validates a POST /stories/sync body and normalizes the channel username, so the player lookup
 * (Player.tgChannel is stored normalized) and the (channel, message) upsert key match however the
 * parser spelled it ("@Inner_Poker" = "inner_poker"). Returns null when a required field is missing.
 */
export function parseStorySync(body: unknown): StorySyncInput | null {
  const b = (body ?? {}) as Record<string, unknown>;
  const { tgMessageId, tgChannelUsername, s3Url, duration, date } = b;
  if (typeof tgMessageId !== "string" || !tgMessageId) return null;
  if (typeof tgChannelUsername !== "string" || typeof s3Url !== "string" || !s3Url) return null;
  if (typeof date !== "string" && typeof date !== "number") return null;
  const channel = normalizeTgChannel(tgChannelUsername);
  const at = new Date(date);
  if (!channel || Number.isNaN(at.getTime())) return null;
  return {
    tgMessageId,
    tgChannelUsername: channel,
    s3Url,
    duration: typeof duration === "number" ? duration : null,
    date: at,
  };
}
