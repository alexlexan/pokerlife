// api/src/lib/notify/quiet.ts — quiet hours: when a notification may go out (NotificationSettings.quietFrom/quietTo, local time).
// Pure; time zones through Intl (no extra dependency), so DST is whatever the runtime's tz data says.

export const DEFAULT_TIMEZONE = "Europe/Moscow";
const DAY = 1440;
const MIN_MS = 60_000;

/** An IANA zone the runtime knows. */
export function validTimezone(tz: string): boolean {
  if (!tz) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

const formats = new Map<string, Intl.DateTimeFormat>();
function formatOf(tz: string): Intl.DateTimeFormat {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    formats.set(tz, f);
  }
  return f;
}

/** Minutes from local midnight (0..1439) of `date` in `tz`. */
export function localMinutes(date: Date, tz: string): number {
  const parts = formatOf(tz).formatToParts(date);
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return (n("hour") % 24) * 60 + n("minute");
}

/** Is local minute `m` inside [from, to)? Wraps past midnight when from > to; from == to = no quiet hours. */
export function inQuiet(m: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? m >= from && m < to : m >= from || m < to;
}

export type QuietSettings = { quietFrom: number; quietTo: number; timezone: string };

/** When a notification created at `now` may be sent: now, or the next local `quietTo` when now is inside quiet hours. */
export function quietSendAfter(now: Date, s: QuietSettings): Date {
  const tz = validTimezone(s.timezone) ? s.timezone : DEFAULT_TIMEZONE;
  const m = localMinutes(now, tz);
  if (!inQuiet(m, s.quietFrom, s.quietTo)) return now;
  const minuteStart = Math.floor(now.getTime() / MIN_MS) * MIN_MS;
  const naive = minuteStart + (((s.quietTo - m) % DAY) + DAY) % DAY * MIN_MS;
  // a DST change in between moves the wall clock: correct by the difference (once is enough for whole-hour shifts)
  let diff = s.quietTo - localMinutes(new Date(naive), tz);
  if (diff > DAY / 2) diff -= DAY;
  if (diff <= -DAY / 2) diff += DAY;
  const fixed = naive + diff * MIN_MS;
  return new Date(fixed > now.getTime() ? fixed : naive);
}
