import fs from "fs";
import path from "path";

export interface NewsroomConfig {
  publish: boolean;
  maxPostsPerRun: number;
  concurrency: number;
  bigCashUsd: number;
  seriesAnnounceDays: number;
  dataDeskEveryHours: number;
}

export const DEFAULT_CONFIG: NewsroomConfig = {
  publish: false,
  maxPostsPerRun: 10,
  concurrency: 5,
  bigCashUsd: 50000,
  seriesAnnounceDays: 7,
  dataDeskEveryHours: 24,
};

export const CONFIG_PATH = path.resolve(__dirname, "../../../newsroom/config.json");

export function loadConfig(file = CONFIG_PATH): NewsroomConfig {
  if (!fs.existsSync(file)) return { ...DEFAULT_CONFIG };
  const raw = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown>;
  const cfg: Record<string, unknown> = { ...DEFAULT_CONFIG };
  for (const [key, def] of Object.entries(DEFAULT_CONFIG)) {
    if (raw[key] === undefined) continue;
    const v = raw[key];
    if (typeof def === "boolean" && typeof v !== "boolean") throw new Error(`newsroom/config.json: ${key} must be boolean`);
    if (typeof def === "number" && !(typeof v === "number" && Number.isInteger(v) && v > 0)) {
      throw new Error(`newsroom/config.json: ${key} must be a positive integer`);
    }
    cfg[key] = v;
  }
  return cfg as unknown as NewsroomConfig;
}
