import "dotenv/config";
import { getTelegramClient, disconnectTelegram, saveCurrentSession } from "./telegram/client";
import { fetchChannelMessages, TgMessage } from "./telegram/channel";
import { createNotionPost } from "./notion/client";
import { syncNotionToDB } from "./sync/notion-to-db";
import { startScraperScheduler } from "./scraper/scheduler";
import { uploadVideoNote } from "./stories/uploader";
import { syncStory } from "./stories/sync";
import { getConfig, setConfig, getTgChannels, getMediaChannels } from "./lib/api";

const STATE_KEY = "tg_poll_state";
const TG_POLL_INTERVAL = 5 * 60 * 1000;
const NOTION_POLL_INTERVAL = 5 * 60 * 1000;

type PollState = Record<string, number>; // channelUsername → lastMessageId

async function loadState(): Promise<PollState> {
  const raw = await getConfig(STATE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as PollState;
  } catch {
    return {};
  }
}

async function saveState(state: PollState): Promise<void> {
  await setConfig(STATE_KEY, JSON.stringify(state));
}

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
  const [state, playerChannels, mediaChannels] = await Promise.all([
    loadState(),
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
    const minId = state[username] ?? 0;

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

        const msgId = Number(msg.id);
        if (!Number.isNaN(msgId) && msgId > (state[username] ?? 0)) {
          state[username] = msgId;
        }
      }
    } catch (err) {
      console.error(`[tg] Error processing @${username}:`, err);
    }
  }

  await saveState(state);
  await saveCurrentSession();
}

async function main() {
  console.log("🃏 PokerLife Parser starting...");

  await pollTelegram();
  await syncNotionToDB();

  setInterval(async () => {
    try {
      console.log("[tg] Polling Telegram...");
      await pollTelegram();
    } catch (err) {
      console.error("[tg] Poll failed:", err);
    }
  }, TG_POLL_INTERVAL);

  setInterval(async () => {
    try {
      console.log("[notion] Syncing ready posts to DB...");
      await syncNotionToDB();
    } catch (err) {
      console.error("[notion] Sync failed:", err);
    }
  }, NOTION_POLL_INTERVAL);

  startScraperScheduler();

  console.log(
    `✅ Running — TG poll every ${TG_POLL_INTERVAL / 60000}m, Notion sync every ${NOTION_POLL_INTERVAL / 60000}m`
  );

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
