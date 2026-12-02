import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { REVALIDATE_TIMEOUT_MS, festivalPageTags, playerPageTags, postPageTags, revalidateWeb } from "./revalidate";
import { fakePrisma } from "../../test/fakePrisma";

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("WEB_INTERNAL_URL", "http://web:3000/");
  vi.stubEnv("REVALIDATE_SECRET", "s3cret");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("revalidateWeb", () => {
  it.each([
    ["WEB_INTERNAL_URL", ""],
    ["REVALIDATE_SECRET", ""],
  ])("is a no-op when %s is unset", async (name, value) => {
    vi.stubEnv(name, value);
    await revalidateWeb(["posts"]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is a no-op without tags", async () => {
    await revalidateWeb([null, undefined, ""]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("POSTs the unique tags with the secret to /api/revalidate", async () => {
    await revalidateWeb(["posts", "post:a", "posts", null]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://web:3000/api/revalidate");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({ "x-revalidate-secret": "s3cret", "Content-Type": "application/json" });
    expect(JSON.parse(init?.body as string)).toEqual({ tags: ["posts", "post:a"] });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(REVALIDATE_TIMEOUT_MS).toBeLessThanOrEqual(5000);
  });

  it("swallows network errors and non-2xx answers", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(revalidateWeb(["posts"])).resolves.toBeUndefined();
    fetchMock.mockResolvedValueOnce(new Response("{}", { status: 401 }));
    await expect(revalidateWeb(["posts"])).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it("gives up after the timeout instead of hanging", async () => {
    fetchMock.mockImplementation((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
    }));
    await expect(revalidateWeb(["posts"], 20)).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
  });
});

describe("page tags", () => {
  it("a post: feeds, home, its page, its players and festival", async () => {
    const db = fakePrisma({
      "post.findUnique": {
        slug: "s", player: { slug: "main" }, players: [{ player: { slug: "a" } }], festival: { slug: "wsop" },
      },
    });
    expect(await postPageTags(db, "id")).toEqual(["posts", "home", "post:s", "player:main", "player:a", "festival:wsop"]);
  });

  it("a missing post: nothing", async () => {
    expect(await postPageTags(fakePrisma({ "post.findUnique": null }), "id")).toEqual([]);
  });

  it("players and festivals", () => {
    expect(playerPageTags("a", "b")).toEqual(["players", "home", "player:a", "player:b"]);
    expect(festivalPageTags("wsop")).toEqual(["festivals", "home", "festival:wsop"]);
  });
});
