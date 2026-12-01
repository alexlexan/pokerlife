import "dotenv/config";
import { getTelegramClient, disconnectTelegram, saveCurrentSession } from "./telegram/client";
import { fetchChannelMessages, TgMessage } from "./telegram/channel";
import { createNotionPost } from "./notion/client";
import { uploadVideoNote } from "./stories/uploader";
import { syncStory } from "./stories/sync";
import { getConfig, setConfig, getTgChannels, getMediaChannels } from "./lib/api";
import { channelKey, migrateLegacyState } from "./lib/tgState";

const TG_POLL_INTERVAL = 5 * 60 * 1000;

async function handleStory(msg: TgMessage, channelUsername: string): Promise<void> {
  if (!msg.rawBuffer) {
    console.warn(`[stories] No buffer for video note #${msg.id}, skipping`);
    return;
  }
  try {
    console.log(`[stories] Uploading video note #${msg.id} from @${channelUsername}`);
    const s3Url = await uploadVideoNote(msg.rawBuffer, channelUsername, msg.id);
    await syncStory({
      tgMessageId: msg.id,
      tgChannelUsername: channelUsername,
      s3Url,
      duration: msg.duration,
      date: msg.date,
    });
    console.log(`[stories] Synced story #${msg.id}: ${s3Url}`);
  } catch (err) {
    console.error(`[stories] Error handling story #${msg.id}:`, err);
  }
}

interface ChannelEntry {
  username: string;
  playerSlug?: string;
  mediaSourceSlug?: string;
}

async function pollTelegram(): Promise<void> {
  const [playerChannels, mediaChannels] = await Promise.all([
    getTgChannels(),
    getMediaChannels(),
  ]);

  const channels: ChannelEntry[] = [
    ...playerChannels.map((c) => ({ username: c.username, playerSlug: c.playerSlug })),
    ...mediaChannels.map((c) => ({ username: c.username, mediaSourceSlug: c.mediaSourceSlug })),
  ];

  if (channels.length === 0) {
    console.log("[tg] No channels configured (add tgChannel to a player or media source)");
    return;
  }

  let client;
  try {
    client = await getTelegramClient();
  } catch (err) {
    console.error("[tg] Failed to connect:", err);
    return;
  }

  for (const { username, playerSlug, mediaSourceSlug } of channels) {
    const key = channelKey(username);
    const minId = Number(await getConfig(key)) || 0;
    let lastId = minId;

    try {
      const messages = await fetchChannelMessages(client, username, 50, minId);

      if (messages.length === 0) {
        console.log(`[tg] No new messages in @${username}`);
        continue;
      }

      console.log(`[tg] @${username}: ${messages.length} new message(s)`);

      for (const msg of messages) {
        if (msg.isVideoNote) {
          await handleStory(msg, username);
        } else {
          await createNotionPost({
            tgMessageId: msg.id,
            tgChannelId: msg.channelId,
            playerSlug,
            mediaSourceSlug,
            text: msg.text,
            transcription: msg.transcription,
            mediaUrls: msg.mediaUrls,
            date: msg.date,
          });
        }

        // save the position after every message (oldest first): a crash on message N must not recreate 1…N-1.
        // lastId, not id: an album's id is its first member, its tail must not be re-fetched next poll
        const msgId = msg.lastId;
        if (Number.isFinite(msgId) && msgId > lastId) {
          lastId = msgId;
          await setConfig(key, String(lastId));
        }
      }
    } catch (err) {
      console.error(`[tg] Error processing @${username}:`, err);
    }
  }

  await saveCurrentSession();
}

async function main() {
  console.log("🃏 PokerLife Parser starting...");

  await migrateLegacyState({ get: getConfig, set: setConfig });

  await pollTelegram();

  setInterval(async () => {
    try {
      console.log("[tg] Polling Telegram...");
      await pollTelegram();
    } catch (err) {
      console.error("[tg] Poll failed:", err);
    }
  }, TG_POLL_INTERVAL);

  console.log(`✅ Running — TG poll every ${TG_POLL_INTERVAL / 60000}m`);

  process.on("SIGTERM", async () => {
    console.log("Shutting down...");
    await disconnectTelegram();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
