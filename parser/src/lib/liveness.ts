/**
 * The TG parser's dead-man signal: after every Telegram poll it pings PARSER_HEALTHCHECK_URL (a healthchecks.io
 * check, period 5 min — ops/README.md «Парсер: сигнал, что жив»). A success ping when the poll reached Telegram and
 * read at least one channel; `/fail` when it could not connect, every channel failed or the poll threw. A parser that
 * is down, stuck or lost its Telegram session stops pinging (or keeps failing) and healthchecks alerts the owner —
 * before, ingestion could stop silently. Never throws; off without the variable.
 */
export interface PollOutcome {
  ok: boolean;
  /** one line for the ping body / the log */
  summary: string;
}

export function pollOutcome(r: { connected: boolean; channels: number; failed: number }): PollOutcome {
  if (r.channels === 0) return { ok: true, summary: "no channels configured" };
  if (!r.connected) return { ok: false, summary: "telegram: could not connect" };
  if (r.failed >= r.channels) return { ok: false, summary: `all ${r.channels} channels failed` };
  return { ok: true, summary: `${r.channels} channels, ${r.failed} failed` };
}

export async function pingLiveness(
  url: string | undefined,
  outcome: PollOutcome,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  if (!url) return false;
  try {
    await fetchImpl(outcome.ok ? url : `${url.replace(/\/+$/, "")}/fail`, {
      method: "POST",
      body: outcome.summary,
      signal: AbortSignal.timeout(10_000),
    });
    return true;
  } catch (e) {
    console.error("[tg] liveness ping failed:", e instanceof Error ? e.message : e);
    return false;
  }
}
