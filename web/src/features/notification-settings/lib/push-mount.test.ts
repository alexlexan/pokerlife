import { describe, expect, it, vi } from "vitest";
import { mountAction, withTimeout } from "./push-mount";

const base = { hasSub: true, owner: "u1", userId: "u1", keyMatches: true, permission: "granted" as NotificationPermission };

describe("mountAction", () => {
  it("no subscription on this device: off", () => {
    expect(mountAction({ ...base, hasSub: false })).toBe("off");
  });

  it("my device with the current key: re-send it", () => {
    expect(mountAction(base)).toBe("repost");
  });

  it("another user's device (or no marker): off, untouched", () => {
    expect(mountAction({ ...base, owner: "u2" })).toBe("foreign");
    expect(mountAction({ ...base, owner: null })).toBe("foreign");
    expect(mountAction({ ...base, keyMatches: false, owner: "u2" })).toBe("foreign");
  });

  it("a stale key: subscribe again when permission is granted, else drop", () => {
    expect(mountAction({ ...base, keyMatches: false })).toBe("resubscribe");
    expect(mountAction({ ...base, keyMatches: false, permission: "default" })).toBe("drop");
    expect(mountAction({ ...base, keyMatches: false, permission: "denied" })).toBe("drop");
  });

  it("waits for the session", () => {
    expect(mountAction({ ...base, userId: null })).toBe("wait");
  });
});

describe("withTimeout", () => {
  it("passes the value through", async () => {
    await expect(withTimeout(Promise.resolve(5), 1000)).resolves.toBe(5);
  });

  it("rejects after the timeout", async () => {
    vi.useFakeTimers();
    const p = withTimeout(new Promise(() => {}), 10_000);
    vi.advanceTimersByTime(10_000);
    await expect(p).rejects.toThrow("timeout");
    vi.useRealTimers();
  });
});
