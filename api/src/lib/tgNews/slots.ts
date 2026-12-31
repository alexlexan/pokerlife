// api/src/lib/tgNews/slots.ts — when a channel's digests go out. Pure.
import type { Locale } from "../notify/texts";

export type DigestPart = "morning" | "evening";
export type Slot = {
  /** Local date and part: "2026-12-31-morning" */
  key: string;
  part: DigestPart;
  at: Date;
  /** The slot before this one */
  previous: Date;
};

const ZONE: Record<Locale, string> = { ru: "Europe/Moscow", en: "America/New_York" };
const HOURS: [DigestPart, number][] = [["morning", 9], ["evening", 19]];
/** A digest the api could not send in time (it was down) still goes out this long after its slot. */
export const LATE_MS = 3 * 60 * 60_000;

/** The wall clock in `zone`, as if it were UTC. */
function wallClock(zone: string, t: number): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric",
  }).formatToParts(new Date(t));
  const n = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
}

/** The moment the clock in `zone` shows `wall`. The second pass is for a guess on the other side of a clock change. */
function fromWallClock(zone: string, wall: number): Date {
  let t = wall;
  for (let i = 0; i < 2; i++) t = wall - (wallClock(zone, t) - t);
  return new Date(t);
}

/** The digest to send now, or null outside the LATE_MS after a slot. */
export function dueSlot(lang: Locale, now: Date): Slot | null {
  const zone = ZONE[lang];
  const today = new Date(wallClock(zone, now.getTime()));
  const slots = [-2, -1, 0].flatMap((shift) => HOURS.map(([part, hour]) => {
    const wall = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + shift, hour);
    return { key: `${new Date(wall).toISOString().slice(0, 10)}-${part}`, part, at: fromWallClock(zone, wall) };
  }));
  const i = slots.filter((s) => s.at <= now).length - 1; // in time order
  if (i < 1 || now.getTime() - slots[i].at.getTime() >= LATE_MS) return null;
  return { ...slots[i], previous: slots[i - 1].at };
}
