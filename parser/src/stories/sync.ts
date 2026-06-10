import axios from "axios";

interface StorySyncData {
  tgMessageId: string;
  tgChannelUsername: string;
  s3Url: string;
  duration?: number;
  date: Date;
}

/**
 * POSTs a story to the API /stories/sync endpoint.
 * Idempotent — safe to call multiple times for the same message.
 */
export async function syncStory(data: StorySyncData): Promise<void> {
  const apiUrl = process.env.API_URL ?? "http://localhost:4000";

  await axios.post(
    `${apiUrl}/stories/sync`,
    {
      tgMessageId: data.tgMessageId,
      tgChannelUsername: data.tgChannelUsername,
      s3Url: data.s3Url,
      duration: data.duration ?? null,
      date: data.date.toISOString(),
    },
    {
      headers: { "x-sync-secret": process.env.SYNC_SECRET },
    }
  );
}
