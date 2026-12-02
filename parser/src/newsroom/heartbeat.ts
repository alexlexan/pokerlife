// parser/src/newsroom/heartbeat.ts — `NR heartbeat`: records newsroom:last-run and pings the dead-man check.
import { parseLastRun } from "./digest";

export interface HeartbeatDeps {
  env: NodeJS.ProcessEnv;
  now: Date;
  getState: (key: string) => Promise<string | null>;
  putState: (key: string, value: string) => Promise<unknown>;
  fetch: typeof fetch;
}

const KEY = "newsroom:last-run";

export async function heartbeat(status: string, d: HeartbeatDeps) {
  if (!/^(start|ok|fail:(\d+|nowork|incomplete))$/.test(status)) throw new Error(`--status must be start, ok or fail:CODE (got "${status}")`);
  // success only from the scheduled run (ops/run-newsroom.sh exports it): a chat run or a stray agent cannot report one
  if (status === "ok" && d.env.NEWSROOM_ORCHESTRATOR !== "1") {
    throw new Error("a success heartbeat is sent only by the scheduled run (NEWSROOM_ORCHESTRATOR=1, ops/run-newsroom.sh)");
  }
  const at = d.now.toISOString();
  let recorded = false;
  let stateError: string | undefined;
  try {
    let value: Record<string, unknown> = { at, status };
    if (status === "start") {
      // keep the previous run's result: the digest of this run shows it
      const prev = parseLastRun(await d.getState(KEY).catch(() => null));
      value = { at, status, prev: prev ? { at: prev.at, status: prev.status } : null };
    }
    await d.putState(KEY, JSON.stringify(value));
    recorded = true;
  } catch (e: any) {
    stateError = e?.message ?? String(e);
  }
  // the ping goes out even when the API is down: that is exactly when the owner must hear about it
  const url = d.env.HEALTHCHECK_URL;
  // healthchecks.io: /start marks the beginning, /fail an error, the bare URL a success
  const ping = !url ? null : status === "start" ? `${url}/start` : status.startsWith("fail") ? `${url}/fail` : url;
  let pinged = false;
  let pingError: string | undefined;
  if (ping) {
    try {
      await d.fetch(ping, { method: "POST", body: status, signal: AbortSignal.timeout(10_000) });
      pinged = true;
    } catch (e: any) {
      pingError = e?.message ?? String(e);
    }
  }
  return { at, status, recorded, pinged, ...(stateError ? { stateError } : {}), ...(pingError ? { pingError } : {}) };
}
