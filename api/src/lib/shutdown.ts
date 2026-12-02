/**
 * Graceful shutdown order: stop taking requests and stop the background jobs (both awaited, at most `timeoutMs`),
 * then close the database. Closing the pool first would fail in-flight requests and a running cron tick mid-write.
 */
export interface ShutdownSteps {
  /** server.close(): resolves once in-flight requests are done. */
  closeServer: () => Promise<void>;
  /** Stop schedulers and wait for a running tick. */
  stopJobs: () => Promise<void>;
  /** prisma.$disconnect() + pool.end(). */
  disconnect: () => Promise<void>;
  /** Called once when the wait times out (e.g. server.closeAllConnections()). */
  onTimeout?: () => void;
  timeoutMs?: number;
  warn?: (msg: string) => void;
}

/** Wait for in-flight work: under Docker's default 10 s stop grace (SIGKILL after it), leaving time to close the DB. */
export const SHUTDOWN_TIMEOUT_MS = 8_000;

export async function gracefulShutdown(steps: ShutdownSteps): Promise<{ timedOut: boolean }> {
  const { timeoutMs = SHUTDOWN_TIMEOUT_MS, warn = console.warn } = steps;
  const settle = (name: string, run: () => Promise<void>) =>
    run().catch((e: unknown) => warn(`[shutdown] ${name}: ${(e as Error)?.message ?? e}`));

  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<"timeout">((r) => {
    timer = setTimeout(() => r("timeout"), timeoutMs);
  });
  const done = Promise.all([settle("server", steps.closeServer), settle("jobs", steps.stopJobs)]).then(() => "done" as const);
  const outcome = await Promise.race([done, timeout]);
  clearTimeout(timer);
  if (outcome === "timeout") {
    warn(`[shutdown] still busy after ${timeoutMs} ms — closing anyway`);
    steps.onTimeout?.();
  }
  await settle("database", steps.disconnect);
  return { timedOut: outcome === "timeout" };
}
