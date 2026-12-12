// api/src/lib/shop/month.ts — prize stock and «one prize a month» count calendar months in Moscow time (UTC+3, no DST).
const MSK_MS = 3 * 3600_000;

/** "YYYY-MM" of `now` in Moscow. */
export const prizeMonth = (now: Date): string => new Date(now.getTime() + MSK_MS).toISOString().slice(0, 7);

/** The UTC instant of 00:00 MSK on the 1st of `now`'s Moscow month. */
export const monthStart = (now: Date): Date => new Date(Date.parse(`${prizeMonth(now)}-01T00:00:00Z`) - MSK_MS);
