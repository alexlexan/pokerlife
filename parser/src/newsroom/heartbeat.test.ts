import { describe, it, expect } from "vitest";
import { heartbeat } from "./heartbeat";

function deps(over: { env?: Record<string, string>; state?: string | null; putFails?: boolean; fetchFails?: boolean } = {}) {
  const puts: Array<[string, string]> = [];
  const pings: Array<{ url: string; body: unknown; signal: unknown }> = [];
  return {
    puts, pings,
    d: {
      env: { HEALTHCHECK_URL: "https://hc-ping.com/u", ...over.env },
      now: new Date("2026-12-10T08:00:00.000Z"),
      getState: async () => over.state ?? null,
      putState: async (key: string, value: string) => {
        if (over.putFails) throw new Error("API down");
        puts.push([key, value]);
      },
      fetch: (async (url: string, init: any) => {
        pings.push({ url, body: init.body, signal: init.signal });
        if (over.fetchFails) throw new Error("timeout");
        return new Response("");
      }) as never,
    },
  };
}

describe("heartbeat", () => {
  it("start stores {at,status,prev} and pings /start with a timeout", async () => {
    const { d, puts, pings } = deps({ state: '{"at":"2026-12-10T03:00:00.000Z","status":"ok","prev":{"at":"x","status":"start"}}' });
    const res = await heartbeat("start", d);
    expect(res).toMatchObject({ status: "start", recorded: true, pinged: true });
    expect(puts).toEqual([["newsroom:last-run", JSON.stringify({ at: "2026-12-10T08:00:00.000Z", status: "start", prev: { at: "2026-12-10T03:00:00.000Z", status: "ok" } })]]);
    expect(pings[0].url).toBe("https://hc-ping.com/u/start");
    expect(pings[0].signal).toBeInstanceOf(AbortSignal);
  });

  it("fail pings /fail even when the API is down", async () => {
    const { d, pings } = deps({ putFails: true });
    const res = await heartbeat("fail:124", d);
    expect(res).toMatchObject({ recorded: false, stateError: "API down", pinged: true });
    expect(pings.map((p) => p.url)).toEqual(["https://hc-ping.com/u/fail"]);
  });

  it("success needs NEWSROOM_ORCHESTRATOR=1", async () => {
    const { d, puts, pings } = deps();
    await expect(heartbeat("ok", d)).rejects.toThrow(/NEWSROOM_ORCHESTRATOR/);
    expect(puts).toEqual([]);
    expect(pings).toEqual([]);
  });

  it("success from the scheduled run pings the bare URL", async () => {
    const { d, puts, pings } = deps({ env: { NEWSROOM_ORCHESTRATOR: "1" } });
    expect(await heartbeat("ok", d)).toMatchObject({ status: "ok", recorded: true, pinged: true });
    expect(puts[0][1]).toBe(JSON.stringify({ at: "2026-12-10T08:00:00.000Z", status: "ok" }));
    expect(pings[0].url).toBe("https://hc-ping.com/u");
  });

  it("a failed ping is reported, not thrown; no URL means no ping", async () => {
    const a = deps({ fetchFails: true });
    expect(await heartbeat("start", a.d)).toMatchObject({ pinged: false, pingError: "timeout" });
    const b = deps({ env: { HEALTHCHECK_URL: "" } });
    expect(await heartbeat("start", b.d)).toMatchObject({ pinged: false });
    expect(b.pings).toEqual([]);
  });

  it("fail:nowork (from --from-run) pings /fail", async () => {
    const { d, pings } = deps();
    expect(await heartbeat("fail:nowork", d)).toMatchObject({ status: "fail:nowork", pinged: true });
    expect(await heartbeat("fail:incomplete", d)).toMatchObject({ status: "fail:incomplete", pinged: true });
    expect(pings[0].url).toBe("https://hc-ping.com/u/fail");
  });

  it("refuses unknown statuses", async () => {
    await expect(heartbeat("done", deps().d)).rejects.toThrow(/status/);
  });
});
