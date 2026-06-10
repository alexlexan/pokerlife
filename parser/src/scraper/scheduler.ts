import cron from "node-cron";
import { scrapePlayerProfile, scrapePlayerResults } from "./hendonmob";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;

async function post(path: string, body: unknown) {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sync-secret": SYNC_SECRET,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`API ${path} returned ${res.status}`);
  return res.json();
}

/**
 * Scrapes a single player and pushes data to the API.
 */
export async function syncPlayer(hendonmobId: string) {
  console.log(`[scraper] Syncing player ${hendonmobId}...`);

  const profile = await scrapePlayerProfile(hendonmobId);
  if (!profile) {
    console.error(`[scraper] Could not scrape profile for ${hendonmobId}`);
    return;
  }

  // Upsert player profile
  await post("/players/scrape", profile);

  // Scrape and push results
  const results = await scrapePlayerResults(hendonmobId);
  if (results.length > 0) {
    await post("/players/scrape/results", { hendonmobId, results });
    console.log(`[scraper] ${profile.nameEn}: ${results.length} results synced`);
  }
}

/**
 * Sync all players tracked in the DB.
 */
async function syncAllPlayers() {
  try {
    const res = await fetch(`${API_URL}/players?scrape=true`, {
      headers: { "x-sync-secret": SYNC_SECRET },
    });
    if (!res.ok) return;

    const players = (await res.json()) as Array<{ hendonmobId: string }>;
    const tracked = players.filter((p) => p.hendonmobId);

    console.log(`[scraper] Syncing ${tracked.length} players...`);

    for (const player of tracked) {
      await syncPlayer(player.hendonmobId);
      // Delay between players to avoid hammering HendonMob
      await new Promise((r) => setTimeout(r, 2000));
    }

    console.log("[scraper] All players synced");
  } catch (err) {
    console.error("[scraper] Sync failed:", err);
  }
}

/**
 * Register cron jobs:
 * - Full sync: every day at 3:00 AM
 * - Can also be triggered manually via syncPlayer()
 */
export function startScraperScheduler() {
  // Daily at 03:00
  cron.schedule("0 3 * * *", async () => {
    console.log("[scraper] Starting daily HendonMob sync...");
    await syncAllPlayers();
  });

  console.log("[scraper] Scheduler started — daily sync at 03:00");
}
