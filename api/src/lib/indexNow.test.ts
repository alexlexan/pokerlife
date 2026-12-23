import { readFileSync } from "fs";
import { join } from "path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INDEXNOW_KEY, pingIndexNow, postIndexUrls } from "./indexNow";
import { fakePrisma } from "../../test/fakePrisma";

const fetchMock = vi.fn<typeof fetch>();
const RU = "https://poker-loop.com/ru/posts/s";
const EN = "https://poker-loop.com/en/posts/s";

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response("", { status: 202 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("FRONTEND_URL", "https://poker-loop.com/");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("the web serves the key file", () => {
  expect(readFileSync(join(__dirname, `../../../web/public/${INDEXNOW_KEY}.txt`), "utf8")).toBe(INDEXNOW_KEY);
});

describe("pingIndexNow", () => {
  it("POSTs the unique urls with the key", async () => {
    await pingIndexNow([RU, EN, RU]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.indexnow.org/indexnow");
    expect(init?.method).toBe("POST");
    expect(JSON.parse(init?.body as string)).toEqual({
      host: "poker-loop.com", key: INDEXNOW_KEY, keyLocation: `https://poker-loop.com/${INDEXNOW_KEY}.txt`, urlList: [RU, EN],
    });
  });

  it.each([
    ["NODE_ENV", "development"],
    ["FRONTEND_URL", "http://localhost:3000"],
    ["FRONTEND_URL", "https://staging.novps.app"],
  ])("sends nothing with %s=%s", async (name, value) => {
    vi.stubEnv(name, value);
    await pingIndexNow([RU]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends nothing without urls", async () => {
    await pingIndexNow([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("swallows network errors, non-2xx answers and timeouts", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await expect(pingIndexNow([RU])).resolves.toBeUndefined();
    fetchMock.mockResolvedValueOnce(new Response("", { status: 429 }));
    await expect(pingIndexNow([RU])).resolves.toBeUndefined();
    fetchMock.mockImplementationOnce((_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener("abort", () => reject(init.signal!.reason));
    }));
    await expect(pingIndexNow([RU], 20)).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(3);
  });
});

describe("postIndexUrls", () => {
  const post = { slug: "s", published: true, origin: "WEB", text: "Текст", textEn: "Text", mediaUrls: [] };
  const urls = (row: object | null) => postIndexUrls(fakePrisma({ "post.findUnique": row }), "id");

  it("both languages of a translated post, Russian only without a translation", async () => {
    expect(await urls(post)).toEqual([RU, EN]);
    expect(await urls({ ...post, textEn: " " })).toEqual([RU]);
  });

  it("nothing for a hidden, thin or missing post", async () => {
    expect(await urls({ ...post, published: false })).toEqual([]);
    expect(await urls({ ...post, origin: "TG" })).toEqual([]);
    expect(await urls(null)).toEqual([]);
  });

  it("does not query when sending is off", async () => {
    vi.stubEnv("NODE_ENV", "test");
    expect(await postIndexUrls(fakePrisma({}), "id")).toEqual([]);
  });
});
