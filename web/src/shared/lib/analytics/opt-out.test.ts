import { describe, expect, it } from "vitest";
import { optOutScript } from "./opt-out";

/** Runs the script on a page with this query, over the same storage. */
const visit = (search: string, store: Map<string, string>) => {
  const window: Record<string, unknown> = {};
  const localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  };
  new Function("window", "location", "localStorage", optOutScript("G-X"))(window, { search }, localStorage);
  return window["ga-disable-G-X"] === true;
};

describe("optOutScript", () => {
  it("is off only after ?analytics=off, and stays off until ?analytics=on", () => {
    const store = new Map<string, string>();
    expect(visit("", store)).toBe(false);
    expect(visit("?analytics=off", store)).toBe(true);
    expect(visit("?utm_source=x", store)).toBe(true);
    expect(visit("?analytics=on", store)).toBe(false);
    expect(visit("", store)).toBe(false);
  });
});
