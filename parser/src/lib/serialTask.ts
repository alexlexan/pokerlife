/**
 * A periodic task that never overlaps itself: a call while the previous run is still going is skipped
 * (a stuck Telegram connect can take ~10 min, longer than the 5-min interval — two polls would read the
 * same position and create the same Notion cards twice). `idle()` resolves when the current run ends,
 * so shutdown can wait for it instead of cutting it between "card created" and "position saved".
 */
export function serialTask(name: string, run: () => Promise<void>) {
  let current: Promise<void> | null = null;
  let stopped = false;
  return {
    /** Starts a run unless one is going or the task is stopped; resolves when it is done. Never throws. */
    run(): Promise<void> {
      if (stopped) return Promise.resolve();
      if (current) {
        console.log(`[${name}] previous poll still running, skipped`);
        return Promise.resolve();
      }
      current = run()
        .catch((err) => console.error(`[${name}] Poll failed:`, err))
        .finally(() => { current = null; });
      return current;
    },
    /** No new runs from now on (shutdown); a run already going continues — await idle() for it. */
    stop(): void {
      stopped = true;
    },
    idle(): Promise<void> {
      return current ?? Promise.resolve();
    },
    get busy(): boolean {
      return current !== null;
    },
  };
}
