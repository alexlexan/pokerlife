import "dotenv/config";
import { getTelegramClient, disconnectTelegram, saveCurrentSession } from "./telegram/client";
import { fetchChannelMessages, TgMessage } from "./telegram/channel";
import { createNotionPost } from "./notion/client";
import { uploadVideoNote } from "./stories/uploader";
import { syncStory } from "./stories/sync";
import { getConfig, setConfig, getTgChannels, getMediaChannels } from "./lib/api";
import { channelKey, migrateLegacyState } from "./lib/tgState";
import { processChannelMessages } from "./telegram/process";
import { planSeries } from "./telegram/series";
import { runXPoll, xSettings } from "./x/run";
import { serialTask } from "./lib/serialTask";
import { pingLiveness, pollOutcome, type PollOutcome } from "./lib/liveness";

/** Media download failures per `<channel>:<message id>` across polls (see telegram/process.ts). */
const mediaFailures = new Map<string, number>();

const TG_POLL_INTERVAL = 5 * 60 * 1000;
/** How long SIGTERM waits for a running poll: under Docker's default 10 s stop grace (the API uses 8 s too). */
const SHUTDOWN_WAIT_MS = 8_000;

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

async function pollTelegram(): Promise<PollOutcome> {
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
    return pollOutcome({ connected: false, channels: 0, failed: 0 });
  }

  let client;
  try {
    client = await getTelegramClient();
  } catch (err) {
    console.error("[tg] Failed to connect:", err);
    return pollOutcome({ connected: false, channels: channels.length, failed: 0 });
  }

  let failed = 0; // channels that failed for any reason
  let active = 0; // channels with new messages
  let failedActive = 0; // of those, failed while writing them (Notion, media)

  for (const { username, playerSlug, mediaSourceSlug } of channels) {
    let hadNews = false;
    const key = channelKey(username);
    const minId = Number(await getConfig(key)) || 0;

    try {
      let messages = await fetchChannelMessages(client, username, 50, minId);

      // player channels: messages posted in a row are one series (merged after moderation, `nr tg merge`); a series
      // still open waits for the next poll — no cards, position unchanged — so it is never split between two polls
      let seriesOf = new Map<string, string>();
      if (playerSlug) {
        const plan = planSeries(messages, new Date());
        seriesOf = plan.seriesOf;
        if (plan.holdFrom !== null) {
          console.log(`[tg] @${username}: ${messages.length - plan.holdFrom} message(s) from #${messages[plan.holdFrom].id} wait — the channel is still posting`);
          messages = messages.slice(0, plan.holdFrom);
        }
      }

      if (messages.length === 0) {
        console.log(`[tg] No new messages in @${username}`);
        continue;
      }

      console.log(`[tg] @${username}: ${messages.length} new message(s)`);
      active++;
      hadNews = true;

      // the position is saved after every message (oldest first): a crash on message N must not recreate 1…N-1;
      // a message whose media failed to download stops the channel there (retried next poll, then created without it)
      await processChannelMessages(username, messages, minId, {
        failures: mediaFailures,
        handleStory: (msg) => handleStory(msg, username),
        createPost: (msg) => createNotionPost({
          tgMessageId: msg.id,
          tgChannelId: msg.channelId,
          playerSlug,
          mediaSourceSlug,
          text: msg.text,
          transcription: msg.transcription,
          mediaUrls: msg.mediaUrls,
          date: msg.date,
          series: seriesOf.get(msg.id),
        }),
        savePosition: (lastId) => setConfig(key, String(lastId)),
      });
    } catch (err) {
      console.error(`[tg] Error processing @${username}:`, err);
      failed++;
      if (hadNews) failedActive++;
    }
  }

  await saveCurrentSession();
  return pollOutcome({ connected: true, channels: channels.length, failed, active, failedActive });
}

async function main() {
  console.log("🃏 PokerLife Parser starting...");

  await migrateLegacyState({ get: getConfig, set: setConfig });

  // Neither poll overlaps itself (lib/serialTask.ts): a slow Telegram connect must not start a second poll
  // on the same read position — that would create the same Notion cards twice.
  const tg = serialTask("tg", async () => {
    console.log("[tg] Polling Telegram...");
    let outcome: PollOutcome;
    try {
      outcome = await pollTelegram();
    } catch (err) {
      await pingLiveness(process.env.PARSER_HEALTHCHECK_URL, { ok: false, summary: `poll threw: ${err instanceof Error ? err.message : err}` });
      throw err;
    }
    if (!outcome.ok) console.error(`[tg] Poll failed: ${outcome.summary}`);
    await pingLiveness(process.env.PARSER_HEALTHCHECK_URL, outcome);
  });
  void tg.run();
  const tgTimer = setInterval(() => void tg.run(), TG_POLL_INTERVAL);

  // X reader: off without X_BEARER_TOKEN; its own interval (src/x/run.ts)
  const x = xSettings();
  const xPoll = serialTask("x", runXPoll);
  let xTimer: NodeJS.Timeout | undefined;
  if (x.token) {
    void xPoll.run();
    xTimer = setInterval(() => void xPoll.run(), x.intervalMs);
    console.log(`✅ X poll every ${x.intervalMs / 60000}m, budget ${x.monthlyUnits} post reads/month`);
  }

  console.log(`✅ Running — TG poll every ${TG_POLL_INTERVAL / 60000}m`);

  // A deploy sends SIGTERM: let a running poll finish (it saves the read position after each card), capped,
  // so a restart does not recreate the cards between "card created" and "position saved".
  let stopping = false;
  const shutdown = async (signal: string) => {
    if (stopping) return;
    stopping = true;
    console.log(`${signal}: waiting for running polls, then shutting down...`);
    // no new poll may start while we wait: it would be cut between "card created" and "position saved"
    clearInterval(tgTimer);
    if (xTimer) clearInterval(xTimer);
    tg.stop();
    xPoll.stop();
    const cap = new Promise((r) => setTimeout(r, SHUTDOWN_WAIT_MS));
    await Promise.race([Promise.all([tg.idle(), xPoll.idle()]), cap]);
    await disconnectTelegram();
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
