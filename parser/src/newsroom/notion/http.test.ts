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
});
