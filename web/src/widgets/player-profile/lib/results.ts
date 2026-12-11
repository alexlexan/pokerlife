import type { PlayerResult } from "@/types/api";

const time = (r: PlayerResult) => (r.date ? Date.parse(r.date) : 0);

/** The profile's results split into live and online, newest first (undated last). */
export const splitResults = (results: PlayerResult[]): { live: PlayerResult[]; online: PlayerResult[] } => {
  const sorted = [...results].sort((a, b) => time(b) - time(a));
  return { live: sorted.filter((r) => !r.online), online: sorted.filter((r) => r.online) };
};
