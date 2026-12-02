// parser/src/newsroom/cli.test.ts — the CLI↔API seam: what actually goes over the wire.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { run } from "./cli";

type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

const parseBody = (b: unknown) => {
  if (typeof b !== "string") return undefined;
  try { return JSON.parse(b); } catch { return b; }
};

function stubFetch(handler: (c: Call) => { status: number; body: unknown } = () => ({ status: 200, body: {} })) {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
    const c: Call = { url, method: init.method ?? "GET", headers: (init.headers ?? {}) as Record<string, string>, body: parseBody(init.body) };
    calls.push(c);
    const r = handler(c);
    return new Response(JSON.stringify(r.body), { status: r.status });
  }));
  return calls;
}

beforeEach(() => {
  vi.stubEnv("AGENT_SECRET", "s");
  vi.stubEnv("API_URL", "http://api");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("cli audit headers", () => {
  it("posts edit sends --agent / --note to the API", async () => {
    const calls = stubFetch();
    await run(["posts", "edit", "some-post", "--agent", "proofreader", "--note", "стиль", "--json", '{"text":"x"}'], { operator: false });
    const edit = calls.find((c) => c.method === "PATCH" && c.url === "http://api/agent/posts/some-post/edit")!;
    expect(edit.headers["x-agent-name"]).toBe("proofreader");
    expect(decodeURIComponent(edit.headers["x-agent-note"])).toBe("стиль");
  });

  it("any write command passes --agent through", async () => {
    const calls = stubFetch();
    await run(["players", "results-add", "ivey", "--agent", "data-desk", "--json", '{"results":[]}'], { operator: false });
    const w = calls.find((c) => c.method === "POST")!;
    expect(w.headers["x-agent-name"]).toBe("data-desk");
  });
});

describe("cli run progress (honest heartbeat)", () => {
  const KEY = "http://api/agent/state/newsroom%3Arun-progress";
  function apiWithProgress(initial: string | null, writeStatus = 200) {
    let progress = initial;
    const calls = stubFetch((c) => {
      if (c.url === KEY && c.method === "GET") return progress === null ? { status: 404, body: { error: "not_found" } } : { status: 200, body: { value: progress } };
      if (c.url === KEY && c.method === "PUT") { progress = (c.body as { value: string }).value; return { status: 200, body: {} }; }
      if (c.url.startsWith("http://api/agent/state/")) return { status: 200, body: {} };
      if (c.url.startsWith("https://hc")) return { status: 200, body: {} };
      return c.method === "GET" ? { status: 200, body: {} } : { status: writeStatus, body: { error: "bad", message: "bad input" } };
    });
    return { calls, progress: () => (progress === null ? null : JSON.parse(progress)) };
  }

  it("a successful write counts", async () => {
    const p = apiWithProgress('{"startedAt":"2026-12-10T07:00:00.000Z","writes":1,"errors":0}');
    await run(["posts", "edit", "s", "--agent", "a", "--note", "n", "--json", '{"text":"x"}'], { operator: false });
    expect(p.progress()).toMatchObject({ writes: 2, errors: 0 });
  });

  it("a failed write counts as an error and still fails", async () => {
    const p = apiWithProgress('{"startedAt":"2026-12-10T07:00:00.000Z","writes":0,"errors":0}', 400);
    await expect(run(["players", "results-add", "ivey", "--json", '{"results":[]}'], { operator: false })).rejects.toThrow("bad input");
    expect(p.progress()).toMatchObject({ writes: 0, errors: 1 });
  });

  it("reads do not count", async () => {
    const p = apiWithProgress('{"startedAt":"t","writes":0,"errors":0}');
    await run(["posts", "get", "s"], { operator: false });
    expect(p.calls.some((c) => c.url === KEY)).toBe(false);
    expect(p.progress()).toMatchObject({ writes: 0 });
  });

  it("heartbeat --status start resets the progress", async () => {
    const p = apiWithProgress('{"startedAt":"old","writes":7,"errors":3}');
    await run(["heartbeat", "--status", "start"], { operator: false });
    expect(p.progress()).toMatchObject({ writes: 0, errors: 0 });
    expect(p.progress().startedAt).not.toBe("old");
  });

  const SINCE = String(Date.parse("2026-12-10T07:00:00.000Z") / 1000);
  const fresh = (o: object) => JSON.stringify({ startedAt: "2026-12-10T07:00:05.000Z", writes: 0, errors: 0, ...o });

  it("heartbeat --from-run: writes → ok (scheduled run only)", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({ writes: 4, errors: 1 }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "ok", run: { writes: 4, errors: 1 } });
    expect(p.calls.find((c) => c.url.startsWith("https://hc"))!.url).toBe("https://hc/u");
  });

  it("heartbeat --from-run: no writes and errors → fail:nowork", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({ writes: 0, errors: 2 }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:nowork" });
    expect(p.calls.find((c) => c.url.startsWith("https://hc"))!.url).toBe("https://hc/u/fail");
  });

  it("heartbeat --from-run: stale progress from an earlier run → fail:nowork", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    apiWithProgress(JSON.stringify({ startedAt: "2026-12-09T23:00:00.000Z", writes: 12, errors: 0 }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:nowork" });
  });

  it("heartbeat --from-run: 0 writes / 0 errors is ok only with the idle marker", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    apiWithProgress(fresh({}));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:nowork" });
    const p = apiWithProgress(fresh({}));
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "");
    expect(await run(["heartbeat", "--status", "idle"], { operator: false })).toMatchObject({ idle: true });
    expect(p.progress()).toMatchObject({ idle: true });
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "ok" });
  });

  it("heartbeat --status idle does not touch last-run or ping", async () => {
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({}));
    await run(["heartbeat", "--status", "idle"], { operator: false });
    expect(p.calls.some((c) => c.url.startsWith("https://hc") || c.url.includes("last-run"))).toBe(false);
  });

  it("heartbeat --from-run needs --since (epoch seconds)", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    apiWithProgress(fresh({ writes: 1 }));
    await expect(run(["heartbeat", "--from-run"], { operator: false })).rejects.toThrow(/--since/);
    await expect(run(["heartbeat", "--from-run", "--since", "yesterday"], { operator: false })).rejects.toThrow(/--since/);
  });

  it("heartbeat --status start is idempotent within a scheduled run (NEWSROOM_RUN_START)", async () => {
    vi.stubEnv("NEWSROOM_RUN_START", SINCE);
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({ writes: 2 }));
    expect(await run(["heartbeat", "--status", "start"], { operator: false })).toMatchObject({ skipped: true });
    expect(p.progress()).toMatchObject({ writes: 2 });
    expect(p.calls.some((c) => c.method === "PUT" || c.url.startsWith("https://hc"))).toBe(false);
  });

  it("heartbeat --status start with NEWSROOM_RUN_START still resets a previous run's progress", async () => {
    vi.stubEnv("NEWSROOM_RUN_START", SINCE);
    const p = apiWithProgress(JSON.stringify({ startedAt: "2026-12-09T23:00:00.000Z", writes: 12, errors: 0 }));
    await run(["heartbeat", "--status", "start"], { operator: false });
    expect(p.progress()).toMatchObject({ writes: 0, errors: 0 });
  });

  it("heartbeat --from-run outside the scheduled run cannot report success", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "");
    apiWithProgress(fresh({ writes: 4 }));
    await expect(run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).rejects.toThrow(/NEWSROOM_ORCHESTRATOR/);
  });
});
