// parser/src/telegram/series.ts — a player who posts one sentence per message: the messages form one series, merged
// into one post after moderation (`nr tg merge`, newsroom/guides/tg-series.md). Pure: no I/O.

/** A pause longer than this ends a series (owner 15.12: 5 min). */
export const SERIES_GAP_MS = 5 * 60_000;
/** A series is closed after this many messages: an evening of stream updates is not one endless post. */
export const SERIES_MAX = 20;

export interface SeriesMessage {
  id: string;
  date: Date;
  /** Video notes go to stories: never part of a series and they do not break one. */
  isVideoNote: boolean;
}

export interface SeriesPlan {
  /** Message id → the series id (its first message id), only for series of 2+ messages. */
  seriesOf: Map<string, string>;
  /** Index of the first message of a series still open at `now` (the channel has not been quiet SERIES_GAP_MS yet):
   *  it and everything after it wait for the next poll, the read position stays before it. null = all ready. */
  holdFrom: number | null;
}

/** Messages oldest first (as fetchChannelMessages returns them). */
export function planSeries(messages: SeriesMessage[], now: Date, gapMs = SERIES_GAP_MS, max = SERIES_MAX): SeriesPlan {
  const runs: { index: number; msg: SeriesMessage }[][] = [];
  messages.forEach((msg, index) => {
    if (msg.isVideoNote) return;
    const run = runs[runs.length - 1];
    const prev = run?.[run.length - 1]?.msg;
    if (run && run.length < max && msg.date.getTime() - prev!.date.getTime() <= gapMs) run.push({ index, msg });
    else runs.push([{ index, msg }]);
  });

  const seriesOf = new Map<string, string>();
  for (const run of runs) if (run.length > 1) for (const { msg } of run) seriesOf.set(msg.id, run[0].msg.id);

  const last = runs[runs.length - 1];
  const open = !!last && last.length < max && now.getTime() - last[last.length - 1].msg.date.getTime() < gapMs;
  return { seriesOf, holdFrom: open ? last[0].index : null };
}
