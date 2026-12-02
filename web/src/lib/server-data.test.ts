import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchDetail } from "./server-data";

function mockFetch(status: number, body: unknown = {}) {
  const fn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

afterEach(() => vi.unstubAllGlobals());

describe("fetchDetail", () => {
  it("encodes the slug and passes the revalidate ttl", async () => {
    const fetch = mockFetch(200, { slug: "a b" });
    expect(await fetchDetail<{ slug: string }>("/posts", "a b/?#", 60)).toEqual({ slug: "a b" });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toMatch(/\/posts\/a%20b%2F%3F%23$/);
    expect(init).toMatchObject({ next: { revalidate: 60, tags: ["post:a b/?#"] } });
  });

  it("tags each detail by collection and raw slug (what the API revalidates)", async () => {
    const fetch = mockFetch(200, {});
    await fetchDetail("/players", "ivan-petrov", 300);
    expect(fetch.mock.calls[0][1]).toMatchObject({ next: { tags: ["player:ivan-petrov"] } });
  });

  it("returns null for a 404", async () => {
    mockFetch(404, { error: "NOT_FOUND" });
    expect(await fetchDetail("/players", "nobody", 300)).toBeNull();
  });

  it("throws for a 5xx (error page, never a 404 that drops the URL from search)", async () => {
    mockFetch(502);
    await expect(fetchDetail("/festivals", "x", 60)).rejects.toThrow(/502/);
  });

  it("throws when the API is unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    await expect(fetchDetail("/streams", "x", 30)).rejects.toThrow(/fetch failed/);
  });
});
