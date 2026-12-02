import { describe, it, expect, vi } from "vitest";
import { createNotionHttp, NotionError } from "./http";

const noLimit = { acquire: async () => {} };
const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

describe("createNotionHttp", () => {
  it("sends auth and version headers", async () => {
    const fetchImpl = vi.fn(async () => json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "tok", fetchImpl, limiter: noLimit, sleep: async () => {} });
    await http.request("POST", "/databases/db/query", { page_size: 1 });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.notion.com/v1/databases/db/query");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
    expect((init.headers as Record<string, string>)["Notion-Version"]).toBe("2022-06-28");
  });

  it("retries 429 honoring Retry-After, then succeeds", async () => {
    const sleeps: number[] = [];
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(json(429, { message: "rate" }, { "retry-after": "2" }))
      .mockResolvedValueOnce(json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async (ms) => { sleeps.push(ms); } });
    await expect(http.request("GET", "/pages/x")).resolves.toEqual({ ok: 1 });
    expect(sleeps).toEqual([2000]);
  });

  it("retries 5xx with backoff and gives up after maxRetries", async () => {
    const fetchImpl = vi.fn(async () => json(502, { message: "bad gateway" }));
    const sleeps: number[] = [];
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async (ms) => { sleeps.push(ms); }, maxRetries: 3 });
    await expect(http.request("GET", "/pages/x")).rejects.toEqual(new NotionError(502, "bad gateway"));
    expect(sleeps).toEqual([1000, 2000, 4000]);
  });

  it("does not retry 400", async () => {
    const fetchImpl = vi.fn(async () => json(400, { message: "validation" }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("GET", "/x")).rejects.toEqual(new NotionError(400, "validation"));
    expect(fetchImpl).toHaveBeenCalledOnce();
  });

  it("retries a non-JSON 502 HTML page like any 5xx", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(new Response("<html>502 Bad Gateway</html>", { status: 502 }))
      .mockResolvedValueOnce(json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("GET", "/x")).resolves.toEqual({ ok: 1 });
    const bad = vi.fn(async () => new Response("<html>504</html>", { status: 504 }));
    const http2 = createNotionHttp({ token: "t", fetchImpl: bad, limiter: noLimit, sleep: async () => {}, maxRetries: 1 });
    await expect(http2.request("GET", "/x")).rejects.toEqual(new NotionError(504, "<html>504</html>"));
  });

  it("retries network errors with backoff, then rethrows NotionError(0)", async () => {
    const sleeps: number[] = [];
    const fetchImpl = vi.fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async (ms) => { sleeps.push(ms); } });
    await expect(http.request("GET", "/x")).resolves.toEqual({ ok: 1 });
    expect(sleeps).toEqual([1000]);
    const down = vi.fn(async () => { throw new Error("ECONNRESET"); });
    const http2 = createNotionHttp({ token: "t", fetchImpl: down, limiter: noLimit, sleep: async () => {}, maxRetries: 2 });
    await expect(http2.request("GET", "/x")).rejects.toEqual(new NotionError(0, "ECONNRESET"));
    expect(down).toHaveBeenCalledTimes(3);
  });

  it("retries 409 conflict_error", async () => {
    const fetchImpl = vi.fn()
      .mockResolvedValueOnce(json(409, { message: "conflict" }))
      .mockResolvedValueOnce(json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("PATCH", "/x", {})).resolves.toEqual({ ok: 1 });
  });

  it("does not retry POST on 5xx, 409 or network errors, but retries 429", async () => {
    for (const status of [500, 502, 409]) {
      const fetchImpl = vi.fn(async () => json(status, { message: "x" }));
      const http = createNotionHttp({ token: "t", fetchImpl, limiter: noLimit, sleep: async () => {} });
      await expect(http.request("POST", "/pages", {})).rejects.toBeInstanceOf(NotionError);
      expect(fetchImpl).toHaveBeenCalledOnce();
    }
    const down = vi.fn(async () => { throw new Error("ECONNRESET"); });
    const http = createNotionHttp({ token: "t", fetchImpl: down, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("POST", "/pages", {})).rejects.toEqual(new NotionError(0, "ECONNRESET"));
    expect(down).toHaveBeenCalledOnce();
    const f429 = vi.fn()
      .mockResolvedValueOnce(json(429, { message: "rate" }, { "retry-after": "1" }))
      .mockResolvedValueOnce(json(200, { ok: 1 }));
    const http2 = createNotionHttp({ token: "t", fetchImpl: f429, limiter: noLimit, sleep: async () => {} });
    await expect(http2.request("POST", "/pages", {})).resolves.toEqual({ ok: 1 });
  });

  it("does not retry PATCH .../children on 5xx, but PATCH /pages still retries", async () => {
    const bad = vi.fn(async () => json(503, { message: "x" }));
    const http = createNotionHttp({ token: "t", fetchImpl: bad, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("PATCH", "/blocks/b/children", {})).rejects.toBeInstanceOf(NotionError);
    expect(bad).toHaveBeenCalledOnce();
    const ok = vi.fn().mockResolvedValueOnce(json(503, { message: "x" })).mockResolvedValueOnce(json(200, { ok: 1 }));
    const http2 = createNotionHttp({ token: "t", fetchImpl: ok, limiter: noLimit, sleep: async () => {} });
    await expect(http2.request("PATCH", "/pages/p", {})).resolves.toEqual({ ok: 1 });
  });

  it("still retries POST database queries (read-only)", async () => {
    const ok = vi.fn().mockResolvedValueOnce(json(503, { message: "x" })).mockResolvedValueOnce(json(200, { ok: 1 }));
    const http = createNotionHttp({ token: "t", fetchImpl: ok, limiter: noLimit, sleep: async () => {} });
    await expect(http.request("POST", "/databases/d/query", {})).resolves.toEqual({ ok: 1 });
  });
});
