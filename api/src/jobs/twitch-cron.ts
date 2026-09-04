import cron from "node-cron";
import { prisma } from "../lib/prisma";
import { checkTwitchLive } from "../lib/twitch";

async function updateTwitchLive() {
  const streams = await prisma.stream.findMany({
    where: { platform: "TWITCH" },
    select: { channelId: true },
  });

  if (!streams.length) return;

  const channelIds = streams.map((s) => s.channelId);
  console.log(`[twitch] Checking ${channelIds.length} channel(s)...`);

  const statuses = await checkTwitchLive(channelIds);
  const liveCount = statuses.filter((s) => s.isLive).length;

  for (const status of statuses) {
    await prisma.stream.updateMany({
      where: { channelId: status.channelId, platform: "TWITCH" },
      data: {
        isLive: status.isLive,
        title: status.title,
        viewerCount: status.viewerCount,
        thumbnailUrl: status.thumbnailUrl,
        lastChecked: new Date(),
      },
    });
  }

  console.log(`[twitch] Updated: ${liveCount} live, ${statuses.length - liveCount} offline`);
}

export function startTwitchCron() {
  // Run immediately on start
  updateTwitchLive().catch((err) => console.error("[twitch] Initial check failed:", err));

  // Then every 5 minutes
  cron.schedule("*/5 * * * *", () => {
    updateTwitchLive().catch((err) => console.error("[twitch] Cron failed:", err));
  });

  console.log("[twitch] Cron started (every 5 min)");
}
