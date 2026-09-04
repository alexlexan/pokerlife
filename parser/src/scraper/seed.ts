import "dotenv/config";
import { syncPlayer } from "./scheduler";
import playersJson from "../../players.json";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;

async function setNameRu(hendonmobId: string, nameRu: string) {
  const res = await fetch(`${API_URL}/players/scrape`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sync-secret": SYNC_SECRET,
    },
    body: JSON.stringify({ hendonmobId, nameRu }),
  });
  if (!res.ok) console.warn(`[seed] Could not set nameRu for ${hendonmobId}`);
}

async function main() {
  console.log(`[seed] Starting seed for ${playersJson.length} player(s)...`);

  for (const entry of playersJson) {
    await syncPlayer(entry.hendonmobId);

    if (entry.nameRu) {
      await setNameRu(entry.hendonmobId, entry.nameRu);
    }

    // Small delay between players
    await new Promise((r) => setTimeout(r, 2000));
  }

  console.log("[seed] Done.");
}

main().catch(console.error);
