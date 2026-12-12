import { describe, expect, it, vi } from "vitest";
import { pingLiveness, pollOutcome } from "./liveness";

describe("pollOutcome", () => {
  it("ok when Telegram answered for at least one channel", () => {
    expect(pollOutcome({ connected: true, channels: 5, failed: 2, active: 3, failedActive: 2 }).ok).toBe(true);
    // one broken channel among quiet ones is in the log, not an outage
    expect(pollOutcome({ connected: true, channels: 20, failed: 1, active: 0, failedActive: 0 }).ok).toBe(true);
    expect(pollOutcome({ connected: true, channels: 20, failed: 0, active: 0 }).ok).toBe(true);
    expect(pollOutcome({ connected: false, channels: 0, failed: 0 }).ok).toBe(true);
  });
  it("fail when it could not connect or every channel failed", () => {
    expect(pollOutcome({ connected: false, channels: 5, failed: 0 }).ok).toBe(false);
    expect(pollOutcome({ connected: true, channels: 3, failed: 3 }).ok).toBe(false);
    // Notion down: the two channels with news fail, eighteen quiet ones do not count
    expect(pollOutcome({ connected: true, channels: 20, failed: 2, active: 2, failedActive: 2 }).ok).toBe(false);
  });
});

describe("pingLiveness", () => {
  it("success → the bare URL, failure → /fail, with the summary as body", async () => {
    const f = vi.fn(async () => new Response("OK"));
    await pingLiveness("https://hc-ping.com/abc", { ok: true, summary: "s" }, f as unknown as typeof fetch);
    await pingLiveness("https://hc-ping.com/abc/", { ok: false, summary: "x" }, f as unknown as typeof fetch);
    expect((f.mock.calls as unknown[][]).map((c) => c[0])).toEqual(["https://hc-ping.com/abc", "https://hc-ping.com/abc/fail"]);
    expect(((f.mock.calls as unknown[][])[1][1] as RequestInit).body).toBe("x");
  });
  it("off without a URL; a network error is swallowed", async () => {
    expect(await pingLiveness(undefined, { ok: true, summary: "" })).toBe(false);
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    const f = vi.fn(async () => { throw new Error("down"); });
    expect(await pingLiveness("https://x", { ok: true, summary: "" }, f as unknown as typeof fetch)).toBe(false);
    err.mockRestore();
  });
});
