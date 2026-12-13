// api/src/jobs/achievements-cron.ts — daily at 00:10 Moscow: «Год с нами» and «Чемпион месяца» (lib/achievements/jobs.ts).
// Everything else about achievements is event-driven. Idempotent (ledger keys + max), so an overlap or a rerun is harmless.
import cron from "node-cron";
import { runAnniversaries, runMonthChampions } from "../lib/achievements/jobs";
import { streamsCronEnabled } from "./streams-cron";

let running: Promise<void> | null = null;
let task: ReturnType<typeof cron.schedule> | null = null;

async function run(): Promise<void> {
  const now = new Date();
  const years = await runAnniversaries(now).catch((e) => { console.error("[achievements] anniversaries failed:", e); return 0; });
  const months = await runMonthChampions(now).catch((e) => { console.error("[achievements] month champions failed:", e); return []; });
  if (years || months.length) console.log(`[achievements] anniversaries ${years}, months ranked ${months.join(", ") || "none"}`);
}

function tick(): Promise<void> {
  if (running) return running;
  running = run().finally(() => { running = null; });
  return running;
}

/** `ACHIEVEMENTS_CRON` = off | false | 0 | no disables it in this process (default on). */
export function startAchievementsCron() {
  if (!streamsCronEnabled(process.env.ACHIEVEMENTS_CRON)) {
    console.log("[achievements] Cron disabled (ACHIEVEMENTS_CRON=off)");
    return;
  }
  void tick(); // catch up after a deploy
  task = cron.schedule("10 0 * * *", () => void tick(), { timezone: "Europe/Moscow" });
  console.log("[achievements] Cron started (daily 00:10 MSK)");
}

export async function stopAchievementsCron(): Promise<void> {
  await task?.stop();
  task = null;
  await running;
}
