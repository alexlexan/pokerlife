/**
 * A periodic task that never overlaps itself: a call while the previous run is still going is skipped
 * (a stuck Telegram connect can take ~10 min, longer than the 5-min interval — two polls would read the
 * same position and create the same Notion cards twice). `idle()` resolves when the current run ends,
 * so shutdown can wait for it instead of cutting it between "card created" and "position saved".
 */
export function serialTask(name: string, run: () => Promise<void>) {
  let current: Promise<void> | null = null;
  return {
    /** Starts a run unless one is going; resolves when this run (or the skipped call) is done. Never throws. */
    run(): Promise<void> {
      if (current) {
        console.log(`[${name}] previous poll still running, skipped`);
        return Promise.resolve();
      }
      current = run()
        .catch((err) => console.error(`[${name}] Poll failed:`, err))
        .finally(() => { current = null; });
      return current;
    },
    idle(): Promise<void> {
      return current ?? Promise.resolve();
    },
    get busy(): boolean {
      return current !== null;
    },
  };
}
