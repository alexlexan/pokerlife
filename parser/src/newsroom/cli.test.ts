// parser/src/newsroom/cli.test.ts — the CLI↔API seam: what actually goes over the wire.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { run, mediaFindQuery } from "./cli";

const mediaMock = vi.hoisted(() => ({ uploadFromUrl: vi.fn() }));
vi.mock("./media", async (importOriginal) => ({ ...(await importOriginal<typeof import("./media")>()), uploadFromUrl: mediaMock.uploadFromUrl }));

const s3Mock = vi.hoisted(() => ({ deleteObject: vi.fn(async (_key: string) => {}) }));
vi.mock("../lib/s3", async (importOriginal) => ({ ...(await importOriginal<typeof import("../lib/s3")>()), deleteObject: s3Mock.deleteObject }));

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

  it("posts edit --add-players sends only the additions; the API appends them (no read-modify-write)", async () => {
    const calls = stubFetch(() => ({ status: 200, body: { slug: "p1", ok: true } }));
    await run(["posts", "edit", "p1", "--agent", "data-desk", "--note", "игроки: +c", "--add-players", "b, c"], { operator: false });
    expect(calls.filter((c) => c.method === "GET" && c.url.includes("/agent/posts/"))).toHaveLength(0);
    const edit = calls.find((c) => c.method === "PATCH")!;
    expect(edit.url).toBe("http://api/agent/posts/p1/edit");
    expect(edit.body).toEqual({ addPlayerSlugs: ["b", "c"] });
    await expect(run(["posts", "edit", "p1", "--agent", "d", "--note", "x", "--add-players", "c", "--json", "{}"], { operator: false })).rejects.toThrow(/alone/);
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
    const p = apiWithProgress(fresh({ writes: 4, errors: 1, done: true }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "ok", run: { writes: 4, errors: 1, done: true } });
    expect(p.calls.find((c) => c.url.startsWith("https://hc"))!.url).toBe("https://hc/u");
  });

  it("heartbeat --from-run: no writes and errors → fail:nowork", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({ writes: 0, errors: 2, done: true }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:nowork" });
    expect(p.calls.find((c) => c.url.startsWith("https://hc"))!.url).toBe("https://hc/u/fail");
  });

  it("heartbeat --from-run: stale progress from an earlier run → fail:nowork", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    apiWithProgress(JSON.stringify({ startedAt: "2026-12-09T23:00:00.000Z", writes: 12, errors: 0 }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:nowork" });
  });

  it("heartbeat --from-run: writes without the done marker → fail:incomplete (the run stopped halfway)", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({ writes: 75, errors: 1 }));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:incomplete" });
    expect(p.calls.find((c) => c.url.startsWith("https://hc"))!.url).toBe("https://hc/u/fail");
  });

  it("heartbeat --from-run: 0 writes / 0 errors is ok only with the done marker", async () => {
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    apiWithProgress(fresh({}));
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "fail:incomplete" });
    const p = apiWithProgress(fresh({}));
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "");
    expect(await run(["heartbeat", "--status", "done"], { operator: false })).toMatchObject({ done: true });
    expect(p.progress()).toMatchObject({ done: true });
    vi.stubEnv("NEWSROOM_ORCHESTRATOR", "1");
    expect(await run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).toMatchObject({ status: "ok" });
  });

  it("heartbeat --status idle is an alias of done", async () => {
    const p = apiWithProgress(fresh({ writes: 2 }));
    expect(await run(["heartbeat", "--status", "idle"], { operator: false })).toMatchObject({ done: true });
    expect(p.progress()).toMatchObject({ writes: 2, done: true });
  });

  it("heartbeat --status done does not touch last-run or ping", async () => {
    vi.stubEnv("HEALTHCHECK_URL", "https://hc/u");
    const p = apiWithProgress(fresh({}));
    await run(["heartbeat", "--status", "done"], { operator: false });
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
    apiWithProgress(fresh({ writes: 4, done: true }));
    await expect(run(["heartbeat", "--from-run", "--since", SINCE], { operator: false })).rejects.toThrow(/NEWSROOM_ORCHESTRATOR/);
  });
});

describe("scout seen --check (cheap seen)", () => {
  const seen = JSON.stringify(["https://site.com/a", "https://site.com/b?id=1"]);
  it("returns only the unseen URLs, not the whole list", async () => {
    const calls = stubFetch((c) => (c.url === "http://api/agent/state/scout%3Apokernews" ? { status: 200, body: { value: seen } } : { status: 404, body: {} }));
    const out = await run(["scout", "seen", "pokernews", "--check", "https://site.com/a/,https://site.com/b/?id=1&utm_medium=x,https://site.com/c"], { operator: false });
    expect(out).toEqual({ key: "pokernews", checked: 3, unseen: ["https://site.com/c"], invalid: [] });
    expect(calls).toHaveLength(1);
  });
  it("a never-written key means everything is unseen", async () => {
    stubFetch(() => ({ status: 404, body: { error: "not_found" } }));
    expect(await run(["scout", "seen", "new-site", "--check", "https://x.com/1"], { operator: false })).toMatchObject({ unseen: ["https://x.com/1"] });
  });
  it("--check-file: URLs from a /tmp/nr-* file (one per line or comma-separated), no long shell line", async () => {
    const file = `/tmp/nr-test-seen-${process.pid}.txt`;
    fs.writeFileSync(file, "https://site.com/a/\nhttps://site.com/c, https://site.com/d\n\n");
    try {
      stubFetch((c) => (c.url === "http://api/agent/state/scout%3Apokernews" ? { status: 200, body: { value: seen } } : { status: 404, body: {} }));
      expect(await run(["scout", "seen", "pokernews", "--check-file", file], { operator: false }))
        .toEqual({ key: "pokernews", checked: 3, unseen: ["https://site.com/c", "https://site.com/d"], invalid: [] });
    } finally { fs.rmSync(file, { force: true }); }
  });
  it("--check-file outside /tmp/nr-* is refused", async () => {
    stubFetch();
    await expect(run(["scout", "seen", "s", "--check-file", "/etc/hosts"], { operator: false })).rejects.toThrow(/\/tmp\/nr-/);
  });
  it("scout mark --urls-file stores the URLs from the file", async () => {
    const file = `/tmp/nr-test-mark-${process.pid}.txt`;
    fs.writeFileSync(file, "https://site.com/x\nhttps://site.com/y\n");
    try {
      const calls = stubFetch((c) => (c.method === "GET" ? { status: 404, body: {} } : { status: 200, body: {} }));
      expect(await run(["scout", "mark", "s", "--urls-file", file], { operator: false })).toMatchObject({ site: "s", added: 2, total: 2 });
      const put = calls.find((c) => c.method === "PUT")!;
      expect(JSON.parse((put.body as { value: string }).value)).toEqual(["https://site.com/x", "https://site.com/y"]);
    } finally { fs.rmSync(file, { force: true }); }
  });
  it("--check needs URLs", async () => {
    stubFetch();
    await expect(run(["scout", "seen", "s", "--check"], { operator: false })).rejects.toThrow(/--check/);
  });
});

describe("cards list --unknown-players", () => {
  it("filters on a non-empty UnknownPlayers and leaves rejected cards out", async () => {
    vi.stubEnv("NOTION_TOKEN", "t");
    vi.stubEnv("NOTION_DATABASE_ID", "db");
    const calls = stubFetch(() => ({ status: 200, body: { results: [], has_more: false } }));
    await run(["cards", "list", "--unknown-players"], { operator: false });
    const q = calls.find((c) => c.url.endsWith("/databases/db/query"))!;
    expect((q.body as { filter: unknown }).filter).toEqual({ and: [
      { property: "Status", select: { does_not_equal: "rejected" } },
      { property: "UnknownPlayers", rich_text: { is_not_empty: true } },
    ] });
  });
});

describe("cards list --owner-rejected", () => {
  it("asks for rejected cards with the owner's reason edited in the last 7 days", async () => {
    vi.stubEnv("NOTION_TOKEN", "t");
    vi.stubEnv("NOTION_DATABASE_ID", "db");
    const calls = stubFetch(() => ({ status: 200, body: { results: [], has_more: false } }));
    await run(["cards", "list", "--owner-rejected", "--include-locked"], { operator: false });
    const and = ((calls.find((c) => c.url.endsWith("/databases/db/query"))!.body as { filter: { and: any[] } }).filter).and;
    expect(and.slice(0, 2)).toEqual([
      { property: "Status", select: { equals: "rejected" } },
      { property: "ReviewReason", rich_text: { starts_with: "отклонено владельцем" } },
    ]);
    const since = Date.parse(and[2].last_edited_time.on_or_after);
    expect(Date.now() - since).toBeGreaterThan(6.9 * 86_400_000);
    expect(Date.now() - since).toBeLessThan(7.1 * 86_400_000);
    expect(and).toHaveLength(3);
  });
});

import fs from "fs";
describe("notion digest --extra-file", () => {
  it("deletes the extra file once the digest is written (no stale lines in the next run)", async () => {
    vi.stubEnv("NOTION_TOKEN", "t");
    vi.stubEnv("NOTION_DATABASE_ID", "db");
    vi.stubEnv("NOTION_DIGEST_PAGE_ID", "page");
    const file = `/tmp/nr-test-digest-${process.pid}-${Date.now()}.txt`;
    fs.writeFileSync(file, "сайт не открылся\n");
    stubFetch((c) => (c.url.startsWith("http://api/agent/state/") ? { status: 404, body: {} } : c.url.startsWith("http://api/") ? { status: 200, body: [] } : { status: 200, body: { results: [], has_more: false } }));
    try {
      const out = await run(["notion", "digest", "--extra-file", file], { operator: false });
      expect(out).toMatchObject({ ok: true, extraFileRemoved: true });
      expect(fs.existsSync(file)).toBe(false);
    } finally {
      fs.rmSync(file, { force: true });
    }
  });
  it("keeps the file when writing the digest fails (the orchestrator can retry)", async () => {
    vi.stubEnv("NOTION_TOKEN", "t");
    vi.stubEnv("NOTION_DATABASE_ID", "db");
    vi.stubEnv("NOTION_DIGEST_PAGE_ID", "page");
    const file = `/tmp/nr-test-digest-fail-${process.pid}-${Date.now()}.txt`;
    fs.writeFileSync(file, "x\n");
    stubFetch((c) => (c.url.startsWith("http://api/agent/state/") ? { status: 404, body: {} } : c.url.startsWith("http://api/") ? { status: 200, body: [] }
      : c.url.includes("/blocks/page/children") && c.method === "PATCH" ? { status: 400, body: { message: "bad" } } : { status: 200, body: { results: [], has_more: false } }));
    try {
      await expect(run(["notion", "digest", "--extra-file", file], { operator: false })).rejects.toThrow();
      expect(fs.existsSync(file)).toBe(true);
    } finally {
      fs.rmSync(file, { force: true });
    }
  });
});

describe("players refresh-queue / HM refresh stamps", () => {
  const KEY = "http://api/agent/state/newsroom%3Ahm-refreshed";
  function api(initial: Record<string, string> | null) {
    let map = initial === null ? null : JSON.stringify(initial);
    const calls = stubFetch((c) => {
      if (c.url === KEY && c.method === "GET") return map === null ? { status: 404, body: {} } : { status: 200, body: { value: map } };
      if (c.url === KEY && c.method === "PUT") { map = (c.body as { value: string }).value; return { status: 200, body: {} }; }
      if (c.url === "http://api/agent/players" && c.method === "GET") return { status: 200, body: [
        { slug: "a", nameEn: "A", hendonmobId: "1", isActive: true }, { slug: "b", nameEn: "B", hendonmobId: "2", isActive: true },
        { slug: "c", nameEn: "C", hendonmobId: null, isActive: true },
      ] };
      if (c.url.startsWith("http://api/agent/state/")) return { status: 404, body: {} };
      if (c.url === "http://api/agent/players" && c.method === "POST") return { status: 200, body: { slug: "new-guy" } };
      return { status: 200, body: { ok: true } };
    });
    return { calls, map: () => (map === null ? null : JSON.parse(map)) };
  }

  it("refresh-queue lists the players refreshed longest ago, never-refreshed first", async () => {
    api({ a: "2025-01-01T00:00:00.000Z" });
    const out = await run(["players", "refresh-queue", "--limit", "5"], { operator: false });
    expect(out).toMatchObject({ limit: 5, players: [{ slug: "b", refreshedAt: null }, { slug: "a", refreshedAt: "2025-01-01T00:00:00.000Z" }], total: 2 });
  });

  it("refresh-queue leaves out players refreshed within the last 30 days", async () => {
    api({ a: new Date(Date.now() - 2 * 86_400_000).toISOString() });
    const out = await run(["players", "refresh-queue"], { operator: false });
    expect(out).toMatchObject({ everyDays: 30, players: [{ slug: "b" }], total: 1 });
  });

  it("players update with the HM summary stamps the player", async () => {
    const a = api(null);
    await run(["players", "update", "b", "--agent", "data-desk", "--json", '{"totalLive":100,"gpiRank":5}'], { operator: false });
    expect(Object.keys(a.map())).toEqual(["b"]);
  });

  it("players upsert with the HM summary stamps the returned slug", async () => {
    const a = api({});
    await run(["players", "upsert", "--agent", "data-desk", "--json", '{"nameEn":"New Guy","hendonmobId":"9","totalLive":1}'], { operator: false });
    expect(Object.keys(a.map())).toEqual(["new-guy"]);
  });

  it("an update without the summary (photo only) does not count as a refresh", async () => {
    const a = api({});
    await run(["players", "update", "b", "--agent", "data-desk", "--json", '{"photoUrl":"https://cdn/x.jpg"}'], { operator: false });
    expect(a.map()).toEqual({});
  });

  it("players update stamps with the index, dropping players no longer in it", async () => {
    const a = api({ gone: "2026-11-01T00:00:00.000Z", a: "2026-11-02T00:00:00.000Z" });
    await run(["players", "update", "b", "--agent", "data-desk", "--json", '{"totalLive":100}'], { operator: false });
    expect(Object.keys(a.map()).sort()).toEqual(["a", "b"]);
  });

  it("players refresh-failed stamps a failed attempt (pushes the player back in the queue), pruning the map", async () => {
    const a = api({ gone: "2025-11-01T00:00:00.000Z", a: "2025-12-01T00:00:00.000Z" });
    const out = await run(["players", "refresh-failed", "b", "--agent", "data-desk"], { operator: false });
    expect(out).toMatchObject({ slug: "b", failed: true });
    expect(a.map()).toEqual({ a: "2025-12-01T00:00:00.000Z", b: { at: expect.any(String), failed: true } });
    // b failed just now: it is retried only after 7 days, so it leaves the queue
    const q = await run(["players", "refresh-queue"], { operator: false });
    expect(q).toMatchObject({ players: [{ slug: "a" }], total: 1 });
  });

  it("players refresh-failed refuses a slug not in the index", async () => {
    api({});
    await expect(run(["players", "refresh-failed", "zzz", "--agent", "data-desk"], { operator: false })).rejects.toThrow(/not in the players index/);
  });

  it("agents cannot write the map by hand", async () => {
    api({});
    await expect(run(["state", "set", "newsroom:hm-refreshed", "--value", "{}"], { operator: false })).rejects.toThrow(/written only/);
  });
});

describe("players history-left", () => {
  const KEY = "http://api/agent/state/newsroom%3Ahm-history-left";
  function api(initial: Record<string, { note: string; at: string }> | null) {
    let map = initial === null ? null : JSON.stringify(initial);
    stubFetch((c) => {
      if (c.url === KEY && c.method === "GET") return map === null ? { status: 404, body: {} } : { status: 200, body: { value: map } };
      if (c.url === KEY && c.method === "PUT") { map = (c.body as { value: string }).value; return { status: 200, body: {} }; }
      if (c.url === "http://api/agent/players" && c.method === "GET") return { status: 200, body: [{ slug: "a", nameEn: "A" }, { slug: "b", nameEn: "B" }] };
      return { status: 200, body: { ok: true } };
    });
    return { map: () => (map === null ? null : JSON.parse(map)) };
  }

  it("lists nothing when the key is missing, then records and appends gaps", async () => {
    const a = api(null);
    expect(await run(["players", "history-left"], { operator: false })).toEqual({ players: [] });
    await run(["players", "history-left", "a", "--note", "online: всё", "--agent", "data-desk"], { operator: false });
    const out = await run(["players", "history-left", "a", "--note", "live: с 2026-11-01", "--agent", "data-desk"], { operator: false });
    expect(out).toEqual({ slug: "a", note: "online: всё; live: с 2026-11-01" });
    expect(a.map().a.note).toBe("online: всё; live: с 2026-11-01");
  });
  it("--replace sets the whole note, --done clears the player", async () => {
    const a = api({ a: { note: "online: всё", at: "2026-12-01T00:00:00.000Z" }, gone: { note: "x", at: "2026-12-01T00:00:00.000Z" } });
    await run(["players", "history-left", "a", "--note", "online: старше 2025-01-01", "--replace", "--agent", "data-desk"], { operator: false });
    expect(Object.keys(a.map())).toEqual(["a"]);
    expect(a.map().a.note).toBe("online: старше 2025-01-01");
    expect(await run(["players", "history-left", "a", "--done", "--agent", "data-desk"], { operator: false })).toEqual({ slug: "a", done: true });
    expect(a.map()).toEqual({});
  });
  it("refuses: a slug not in the index, no --agent, flags without a slug, neither --note nor --done", async () => {
    api(null);
    await expect(run(["players", "history-left", "zzz", "--note", "x", "--agent", "d"], { operator: false })).rejects.toThrow(/not in the players index/);
    await expect(run(["players", "history-left", "a", "--note", "x"], { operator: false })).rejects.toThrow(/agent/);
    await expect(run(["players", "history-left", "--done", "a", "--agent", "d"], { operator: false })).rejects.toThrow(/slug first/);
    await expect(run(["players", "history-left", "a", "--agent", "d"], { operator: false })).rejects.toThrow(/--note/);
  });
  it("agents cannot write the key with state set", async () => {
    api(null);
    await expect(run(["state", "set", "newsroom:hm-history-left", "--value", "{}"], { operator: false })).rejects.toThrow(/written only by its own command/);
  });
});

describe("names (name dictionary)", () => {
  it("names find sends each quoted name as its own ?q", async () => {
    const calls = stubFetch(() => ({ status: 200, body: [] }));
    await run(["names", "find", "Илья Трифанов", "Ласовский"], { operator: false });
    expect(calls[0].method).toBe("GET");
    const u = new URL(calls[0].url);
    expect(u.pathname).toBe("/agent/names/find");
    expect(u.searchParams.getAll("q")).toEqual(["Илья Трифанов", "Ласовский"]);
  });

  it("names find without a name fails before the API", async () => {
    const calls = stubFetch();
    await expect(run(["names", "find"], { operator: false })).rejects.toThrow("missing <name>");
    expect(calls).toEqual([]);
  });

  it("names add posts the JSON with --agent; names list --unverified", async () => {
    const calls = stubFetch();
    await run(["names", "add", "--agent", "translator-1", "--json", '{"ru":"Вусден","en":"Vusden","kind":"player","source":"transliteration","confidence":"transliterated"}'], { operator: false });
    const add = calls.find((c) => c.method === "POST" && c.url === "http://api/agent/names")!;
    expect(add.body).toMatchObject({ ru: "Вусден", confidence: "transliterated" });
    expect(add.headers["x-agent-name"]).toBe("translator-1");
    await run(["names", "list", "--unverified"], { operator: false });
    expect(calls.some((c) => c.method === "GET" && c.url === "http://api/agent/names?unverified=true")).toBe(true);
  });
});

describe("media find / patch (library)", () => {
  it("passes the filters through as the API query", () => {
    const q = mediaFindQuery({ player: "ivan", kind: "generated", "min-width": "1200", unused: true, since: "2026-01-01", url: "https://cdn/x.jpg", limit: "5" });
    expect(Object.fromEntries(q)).toEqual({
      player: "ivan", kind: "GENERATED", minWidth: "1200", unused: "true", since: "2026-01-01", url: "https://cdn/x.jpg", limit: "5",
    });
    expect(mediaFindQuery({}).toString()).toBe("");
  });

  it.each([
    [{ kind: "photos" }, /--kind must be one of/],
    [{ "min-width": "big" }, /--min-width/],
    [{ unused: "yes" }, /--unused takes no value/],
    [{ since: "yesterday" }, /--since/],
  ])("rejects bad flags %o", (flags, err) => {
    expect(() => mediaFindQuery(flags as Record<string, string | true>)).toThrow(err);
  });

  it("media find --unused --min-width 1200 goes over the wire as one GET", async () => {
    const calls = stubFetch(() => ({ status: 200, body: [] }));
    await run(["media", "find", "--tag", "cover", "--unused", "--min-width", "1200"], { operator: false });
    expect(calls).toHaveLength(1);
    const u = new URL(calls[0].url);
    expect(u.pathname).toBe("/agent/media");
    expect(Object.fromEntries(u.searchParams)).toEqual({ tag: "cover", unused: "true", minWidth: "1200" });
  });

  it("media patch <id> sends the JSON as PATCH /agent/media/:id", async () => {
    const calls = stubFetch();
    await run(["media", "patch", "m1", "--json", '{"width":1600,"height":900,"tags":["cover"]}'], { operator: false });
    expect(calls[0]).toMatchObject({ method: "PATCH", url: "http://api/agent/media/m1", body: { width: 1600, height: 900, tags: ["cover"] } });
  });
});

describe("media upload flags", () => {
  beforeEach(() => {
    mediaMock.uploadFromUrl.mockReset();
    mediaMock.uploadFromUrl.mockResolvedValue({ url: "https://cdn/u.jpg", width: 1600, height: 900 });
  });

  it("--allow-small swallowing the url still uploads that url with the override on (operator)", async () => {
    const calls = stubFetch(() => ({ status: 201, body: { id: "m1" } }));
    await run(["media", "upload", "--tag", "cover", "--allow-small", "https://x.com/a.jpg"], { operator: true });
    expect(mediaMock.uploadFromUrl).toHaveBeenCalledWith("https://x.com/a.jpg", expect.objectContaining({ allowSmall: true, role: "cover" }));
    const post = calls.find((c) => c.method === "POST" && c.url === "http://api/agent/media")!;
    expect(post.body).toMatchObject({ url: "https://cdn/u.jpg", width: 1600, sourceUrl: "https://x.com/a.jpg", tags: ["cover"] });
    expect(post.body).not.toHaveProperty("kind"); // no --kind: the API's default on create, the row's kind on re-upload
  });

  it("returns the library row with the measured width and height", async () => {
    stubFetch(() => ({ status: 201, body: { id: "m1", url: "https://cdn/u.jpg" } }));
    const out = await run(["media", "upload", "https://x.com/a.jpg", "--tag", "post"], { operator: false });
    expect(out).toEqual({ id: "m1", url: "https://cdn/u.jpg", width: 1600, height: 900 });
  });

  it("--allow-small as the last flag works too; with a junk value it is an error", async () => {
    stubFetch(() => ({ status: 201, body: {} }));
    await run(["media", "upload", "https://x.com/a.jpg", "--allow-small"], { operator: true });
    expect(mediaMock.uploadFromUrl).toHaveBeenCalledWith("https://x.com/a.jpg", expect.objectContaining({ allowSmall: true }));
    await expect(run(["media", "upload", "https://x.com/a.jpg", "--allow-small", "yes"], { operator: true })).rejects.toThrow(/takes no value/);
  });

  it("--kind typo is an error, not a silent PHOTO", async () => {
    const calls = stubFetch();
    await expect(run(["media", "upload", "https://x.com/a.jpg", "--kind", "generatd"], { operator: false })).rejects.toThrow(/--kind must be one of/);
    expect(mediaMock.uploadFromUrl).not.toHaveBeenCalled();
    expect(calls.some((c) => c.url.startsWith("http://api/agent/media"))).toBe(false);
  });

  it("--kind is case-insensitive (media find and upload)", async () => {
    expect(mediaFindQuery({ kind: "PHOTO" }).get("kind")).toBe("PHOTO");
    expect(mediaFindQuery({ kind: "Generated" }).get("kind")).toBe("GENERATED");
    const calls = stubFetch(() => ({ status: 201, body: {} }));
    await run(["media", "upload", "https://x.com/a.jpg", "--kind", "PHOTO"], { operator: false });
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ kind: "PHOTO" });
  });

  it("--kind generated is stored as GENERATED", async () => {
    const calls = stubFetch(() => ({ status: 201, body: {} }));
    await run(["media", "upload", "https://doop.design/a/x.webp", "--kind", "generated"], { operator: false });
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ kind: "GENERATED" });
  });

  it("--source-url is validated and normalized before it is sent as Referer", async () => {
    const calls = stubFetch(() => ({ status: 201, body: {} }));
    await expect(run(["media", "upload", "https://x.com/a.jpg", "--source-url", "not a url"], { operator: false })).rejects.toThrow(/--source-url must be an http\(s\) URL/);
    expect(mediaMock.uploadFromUrl).not.toHaveBeenCalled();
    await run(["media", "upload", "https://x.com/a.jpg", "--source-url", "https://News.example.com/story"], { operator: false });
    expect(mediaMock.uploadFromUrl).toHaveBeenCalledWith("https://x.com/a.jpg", expect.objectContaining({ referer: "https://news.example.com/story" }));
    expect(calls.find((c) => c.method === "POST")!.body).toMatchObject({ sourceUrl: "https://news.example.com/story" });
  });
});

describe("nr-admin media backfill-dims", () => {
  /** A real PNG header (signature + IHDR) so image-size reads the pixel size. */
  const pngBytes = (w: number, h: number) => {
    const b = Buffer.alloc(33);
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
    b.writeUInt32BE(13, 8);
    b.write("IHDR", 12, "latin1");
    b.writeUInt32BE(w, 16);
    b.writeUInt32BE(h, 20);
    return b;
  };

  function stubWorld(rows: { id: string; url: string; width: number | null }[]) {
    const calls: Call[] = [];
    vi.stubEnv("S3_PUBLIC_URL", "https://cdn.example.com");
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit = {}) => {
      const c: Call = { url, method: init.method ?? "GET", headers: (init.headers ?? {}) as Record<string, string>, body: parseBody(init.body) };
      calls.push(c);
      if (url.startsWith("https://cdn.example.com/")) return new Response(new Uint8Array(pngBytes(1600, 900)), { status: 200 });
      if (c.method === "GET" && url.startsWith("http://api/agent/media?")) return new Response(JSON.stringify(rows.filter((r) => r.width == null)));
      const m = url.match(/^http:\/\/api\/agent\/media\/(.+)$/);
      if (c.method === "PATCH" && m) {
        const row = rows.find((r) => r.id === decodeURIComponent(m[1]))!;
        row.width = (c.body as { width: number }).width;
        return new Response(JSON.stringify(row));
      }
      throw new Error(`unexpected fetch ${c.method} ${url}`);
    }));
    return calls;
  }

  it("PATCHes a row without width with the file's size; a foreign host is reported, not downloaded", async () => {
    const rows = [
      { id: "a", url: "https://cdn.example.com/assets/library/a.png", width: null },
      { id: "b", url: "https://evil.example.org/b.png", width: null },
    ];
    const calls = stubWorld(rows);
    const out = await run(["media", "backfill-dims"], { operator: true });
    expect(calls[0].url).toContain("noSize=true");
    expect(calls.find((c) => c.method === "PATCH")).toMatchObject({ url: "http://api/agent/media/a", body: { width: 1600, height: 900 } });
    expect(calls.some((c) => c.url.startsWith("https://evil."))).toBe(false);
    expect(out).toEqual({ checked: 2, updated: 1, failed: [{ id: "b", url: "https://evil.example.org/b.png", error: expect.stringMatching(/not on our CDN/) }] });
  });

  it("--limit caps the rows checked", async () => {
    stubWorld([
      { id: "a", url: "https://cdn.example.com/a.png", width: null },
      { id: "b", url: "https://cdn.example.com/b.png", width: null },
    ]);
    expect(await run(["media", "backfill-dims", "--limit", "1"], { operator: true })).toMatchObject({ checked: 1, updated: 1 });
  });

  it("is refused through the agents' CLI", async () => {
    stubWorld([]);
    await expect(run(["media", "backfill-dims"], { operator: false })).rejects.toThrow(/operator command/);
  });
});

describe("notion setup-feedback", () => {
  it("creates the feedback database under the digest page with the API's property names (operator only)", async () => {
    vi.stubEnv("NOTION_TOKEN", "t");
    vi.stubEnv("NOTION_DIGEST_PAGE_ID", "digest-page");
    const calls = stubFetch(() => ({ status: 200, body: { id: "fb-db-1", url: "https://notion.so/fb-db-1" } }));
    await expect(run(["notion", "setup-feedback"], { operator: false })).rejects.toThrow(/operator command/);
    const out = await run(["notion", "setup-feedback"], { operator: true });
    expect(out).toMatchObject({ databaseId: "fb-db-1", env: "NOTION_FEEDBACK_DB_ID=fb-db-1" });
    const c = calls.find((x) => x.url === "https://api.notion.com/v1/databases")!;
    expect(c.method).toBe("POST");
    const body = c.body as { parent: unknown; properties: Record<string, Record<string, unknown>> };
    expect(body.parent).toEqual({ type: "page_id", page_id: "digest-page" });
    expect(Object.keys(body.properties).sort()).toEqual(
      ["Name", "Тип", "Статус", "Контакт", "Имя", "Компания", "Интерес", "Страница", "Браузер", "Пользователь", "Скриншот", "Создано"].sort(),
    );
    expect(Object.keys(body.properties["Страница"])).toEqual(["url"]);
    expect(Object.keys(body.properties["Создано"])).toEqual(["date"]);
  });
});

describe("cli prediction markets wire", () => {
  it("points adjust sends user, numeric delta and note", async () => {
    const calls = stubFetch();
    await run(["points", "adjust", "a@b.c", "-10", "--note", "x"], { operator: true });
    const c = calls.find((x) => x.url === "http://api/agent/points/adjust")!;
    expect(c.method).toBe("POST");
    expect(c.body).toEqual({ user: "a@b.c", delta: -10, note: "x" });
  });
  it("points adjust accepts +N", async () => {
    const calls = stubFetch();
    await run(["points", "adjust", "a@b.c", "+5", "--note", "x"], { operator: true });
    expect(calls.find((x) => x.url === "http://api/agent/points/adjust")!.body).toEqual({ user: "a@b.c", delta: 5, note: "x" });
  });
  it("shop orders passes the status filter", async () => {
    const calls = stubFetch();
    await run(["shop", "orders", "--status", "NEW"], { operator: true });
    expect(calls.some((x) => x.url === "http://api/agent/shop/orders?status=NEW")).toBe(true);
  });
  it("shop done sends the note", async () => {
    const calls = stubFetch();
    await run(["shop", "done", "o1", "--note", "ticket sent"], { operator: true });
    expect(calls.find((x) => x.url === "http://api/agent/shop/orders/o1/done")!.body).toEqual({ note: "ticket sent" });
  });
  it("shop cancel sends the note", async () => {
    const calls = stubFetch();
    await run(["shop", "cancel", "o1", "--note", "no tournament"], { operator: true });
    expect(calls.find((x) => x.url === "http://api/agent/shop/orders/o1/cancel")!.body).toEqual({ note: "no tournament" });
  });
  it("shop commands are operator-only", async () => {
    stubFetch();
    await expect(run(["shop", "done", "o1", "--note", "x"], { operator: false })).rejects.toThrow(/operator command/);
  });
  it("feedback list passes the status filter", async () => {
    const calls = stubFetch();
    await run(["feedback", "list", "--status", "IN_PROGRESS"], { operator: true });
    expect(calls.some((x) => x.url === "http://api/agent/feedback?status=IN_PROGRESS")).toBe(true);
  });
  it("feedback done posts to the report", async () => {
    const calls = stubFetch();
    await run(["feedback", "done", "f1"], { operator: true });
    expect(calls.some((x) => x.url === "http://api/agent/feedback/f1/done" && x.method === "POST")).toBe(true);
  });
  it("feedback commands are operator-only", async () => {
    stubFetch();
    await expect(run(["feedback", "done", "f1"], { operator: false })).rejects.toThrow(/operator command/);
  });
  it("markets create adds createdBy from --agent", async () => {
    const calls = stubFetch();
    await run(["markets", "create", "--json", '{"kind":"WINNER","question":"Q","closesAt":"2027-01-01T00:00:00Z","outcomes":[{"label":"A"},{"label":"B"}]}', "--agent", "dev"], { operator: false });
    const c = calls.find((x) => x.url === "http://api/agent/markets")!;
    expect(c.method).toBe("POST");
    expect(c.body).toMatchObject({ question: "Q", createdBy: "dev" });
  });
});

describe("videos", () => {
  const op = { operator: true };
  const S3 = { S3_ENDPOINT: "http://s3", S3_ACCESS_KEY: "key-id", S3_SECRET_KEY: "very-secret", S3_BUCKET: "bucket", S3_PUBLIC_URL: "https://cdn" };
  const exitCode = process.exitCode;
  beforeEach(() => {
    for (const [name, value] of Object.entries(S3)) vi.stubEnv(name, value);
    s3Mock.deleteObject.mockClear();
  });
  afterEach(() => { process.exitCode = exitCode; });
  const writing = [
    ["update", "a", "ru", "--json", '{"title":"x"}'],
    ["remove", "a", "ru", "--yes"],
    ["show", "a", "ru"],
    ["hide", "a", "ru"],
  ];

  it("show and hide only flip `hidden`", async () => {
    const calls = stubFetch(() => ({ status: 200, body: { removed: [] } }));
    await run(["videos", "show", "final-table", "ru"], op);
    await run(["videos", "hide", "final-table", "ru"], op);
    expect(calls.map((c) => [c.method, c.url, c.body])).toEqual([
      ["PATCH", "http://api/agent/learn-videos/final-table/ru", { hidden: false }],
      ["PATCH", "http://api/agent/learn-videos/final-table/ru", { hidden: true }],
    ]);
  });
  it("remove needs --yes, then deletes the files the API returned", async () => {
    const file = "https://cdn/assets/learn/a/ru/1.mp4";
    const calls = stubFetch(() => ({ status: 200, body: { slug: "a", lang: "ru", removed: [file] } }));
    await expect(run(["videos", "remove", "a", "ru"], op)).rejects.toThrow(/--yes/);
    expect(calls).toHaveLength(0);
    expect(await run(["videos", "remove", "a", "ru", "--yes"], op)).toEqual({ slug: "a", lang: "ru", deleted: [file], failed: [] });
    expect(s3Mock.deleteObject).toHaveBeenCalledWith("assets/learn/a/ru/1.mp4");
    expect(process.exitCode).toBe(exitCode);
  });
  it.each(writing)("%s reports files it could not delete as not done", async (...args) => {
    const [gone, kept] = ["https://cdn/assets/learn/a/ru/1.mp4", "https://cdn/assets/learn/a/ru/2.mp4"];
    stubFetch(() => ({ status: 200, body: { slug: "a", lang: "ru", removed: [gone, kept] } }));
    s3Mock.deleteObject.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("down"));
    expect(await run(["videos", ...args], op)).toEqual({
      slug: "a", lang: "ru", deleted: [gone], failed: [kept],
      warning: "NOT DONE: these files are still public, delete them by hand; the API will not list them again",
    });
    expect(process.exitCode).toBe(1);
  });
  it.each(writing)("%s asks the API nothing while S3 is not set up", async (...args) => {
    const calls = stubFetch();
    vi.stubEnv("S3_SECRET_KEY", "");
    vi.stubEnv("S3_PUBLIC_URL", undefined);
    const error = await run(["videos", ...args], op).then(() => "", (e: Error) => e.message);
    expect(error).toBe("S3 is not configured, so old files could not be deleted: set S3_SECRET_KEY, S3_PUBLIC_URL");
    expect(calls).toHaveLength(0);
  });
  it("update sends the JSON as it is", async () => {
    const calls = stubFetch(() => ({ status: 200, body: { removed: [] } }));
    await run(["videos", "update", "a", "ru", "--json", '{"title":"x"}'], op);
    expect(calls.map((c) => [c.method, c.url, c.body])).toEqual([["PATCH", "http://api/agent/learn-videos/a/ru", { title: "x" }]]);
  });
  it("add posts the JSON", async () => {
    const calls = stubFetch(() => ({ status: 201, body: { slug: "a", lang: "ru", hidden: true } }));
    await run(["videos", "add", "--json", '{"slug":"a","lang":"ru"}'], op);
    expect(calls.map((c) => [c.method, c.url, c.body])).toEqual([["POST", "http://api/agent/learn-videos", { slug: "a", lang: "ru" }]]);
  });
  it("encode and upload refuse a relative folder", async () => {
    await expect(run(["videos", "encode", "/tmp/a.mp4", "--out", "x"], op)).rejects.toThrow("--out must be an absolute path");
    await expect(run(["videos", "upload", "a", "ru", "--dir", "x"], op)).rejects.toThrow("--dir must be an absolute path");
  });
  it("remove --yes=false is not a yes", async () => {
    const calls = stubFetch();
    await expect(run(["videos", "remove", "a", "ru", "--yes=false"], op)).rejects.toThrow(/add --yes/);
    expect(calls).toHaveLength(0);
  });
  const changing = (slug: string) => [
    ["add", "--json", JSON.stringify({ slug, lang: "ru" })],
    ["update", slug, "ru", "--json", '{"title":"x"}'],
    ["remove", slug, "ru", "--yes"],
  ];
  const local = ["http://localhost:4000", "http://127.0.0.1:4000", "http://[::1]:4000", undefined];
  it.each(local)("with a local API (%s) only test- videos are added, updated or removed", async (url) => {
    vi.stubEnv("API_URL", url);
    const calls = stubFetch(() => ({ status: 200, body: { removed: [] } }));
    for (const args of changing("a-test-")) {
      await expect(run(["videos", ...args], op)).rejects.toThrow(/local API.*shared with prod.*test-/);
    }
    expect(calls).toHaveLength(0);
    for (const args of changing("test-a")) await run(["videos", ...args], op);
    expect(calls).toHaveLength(3);
  });
  it("show and hide work locally on any video", async () => {
    vi.stubEnv("API_URL", "http://localhost:4000");
    const calls = stubFetch(() => ({ status: 200, body: { removed: [] } }));
    await run(["videos", "show", "a", "ru"], op);
    await run(["videos", "hide", "a", "ru"], op);
    expect(calls).toHaveLength(2);
  });
  it("encode refuses a relative path", async () => {
    await expect(run(["videos", "encode", "a.mp4", "--out", "/tmp/x"], op)).rejects.toThrow(/absolute/);
  });
  it.each([["--at"], ["--at="], ["--at", "soon"], ["--at", "-1"], ["--at", "  "], ["--at", "Infinity"]])("poster refuses %s %s", async (...at) => {
    await expect(run(["videos", "poster", "/tmp/a.mp4", "--out", "/tmp/x", ...at], op)).rejects.toThrow(/--at/);
  });
});
