import { describe, it, expect } from "vitest";
import { migrateLegacyState, channelKey } from "./tgState";

describe("migrateLegacyState", () => {
  it("writes per-channel keys that do not exist yet and marks the legacy key", async () => {
    const store = new Map<string, string>([
      ["tg_poll_state", JSON.stringify({ Inner: 120, media_x: 55 })],
      [channelKey("media_x"), "60"],
    ]);
    const io = { get: async (k: string) => store.get(k) ?? null, set: async (k: string, v: string) => { store.set(k, v); } };
    await migrateLegacyState(io);
    expect(store.get(channelKey("inner"))).toBe("120");
    expect(store.get(channelKey("media_x"))).toBe("60"); // newer per-channel value wins
    expect(store.get("tg_poll_state")).toBe('"migrated"');
    await migrateLegacyState(io); // idempotent
    expect(store.get(channelKey("inner"))).toBe("120");
  });
});
