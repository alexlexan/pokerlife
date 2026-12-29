import { afterEach, expect, it, vi } from "vitest";
import { fetchLearnVideo, fetchLearnVideos } from "./queries";

const mock = (status: number, body: unknown) => {
  const fn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fn);
  return fn;
};
afterEach(() => vi.unstubAllGlobals());

it("the list carries the language, the limit and the cache tag", async () => {
  const f = mock(200, []);
  await fetchLearnVideos("ru", { limit: 3, ttl: 3600 });
  expect(f.mock.calls[0][0]).toMatch(/\/learn\/videos\?lang=ru&limit=3$/);
  expect(f.mock.calls[0][1]).toMatchObject({ next: { revalidate: 3600, tags: ["learn-videos"] } });
});

it("one video: found, only in another language, nowhere, API down", async () => {
  const f = mock(200, { slug: "a" });
  expect(await fetchLearnVideo("a", "en")).toEqual({ video: { slug: "a" } });
  expect(f.mock.calls[0][1]).toMatchObject({ next: { tags: ["learn-videos", "learn-video:a"] } });
  mock(404, { error: "other_language", message: "", details: { langs: ["ru"] } });
  expect(await fetchLearnVideo("a", "en")).toEqual({ langs: ["ru"] });
  mock(404, { error: "not_found", message: "" });
  expect(await fetchLearnVideo("a", "en")).toBeNull();
  mock(502, {});
  await expect(fetchLearnVideo("a", "en")).rejects.toThrow(/502/);
});
