// api/src/jobs/tg-news-cron.ts — every minute: digests of the site's news → our Telegram channels (lib/tgNews/publish.ts).
import cron from "node-cron";
import { newsChannels, publishNews } from "../lib/tgNews/publish";

let running: Promise<void> | null = null;
let task: ReturnType<typeof cron.schedule> | null = null;

function tick(): Promise<void> {
  running ??= publishNews()
    .catch((e) => console.error("[tg-news] run failed:", e))
    .finally(() => {
      running = null;
    });
  return running;
}

/** Off unless TELEGRAM_BOT_TOKEN and TELEGRAM_NEWS_RU / TELEGRAM_NEWS_EN are set. */
export function startTgNewsCron() {
  const channels = newsChannels();
  if (!channels.length) {
    console.log("[tg-news] Off (no TELEGRAM_NEWS_RU / TELEGRAM_NEWS_EN)");
    return;
  }
  void tick();
  task = cron.schedule("* * * * *", () => void tick());
  console.log(`[tg-news] Cron started (every 1 min): ${channels.map((c) => c.chat).join(", ")}`);
}

/** Graceful shutdown: no new runs; the one in progress finishes first. */
export async function stopTgNewsCron(): Promise<void> {
  await task?.stop();
  task = null;
  await running;
}
