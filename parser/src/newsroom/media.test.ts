// parser/src/newsroom/media.test.ts
import { describe, it, expect, vi } from "vitest";
import { uploadFromUrl, MAX_IMAGE_BYTES } from "./media";

const MAGIC: Record<string, number[]> = {
  "image/jpeg": [0xff, 0xd8, 0xff],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  "image/gif": [0x47, 0x49, 0x46, 0x38],
};
const bytes = (n: number, type: string) => {
  const b = new Uint8Array(Math.max(n, 16));
  b.set(MAGIC[type] ?? [], 0);
  return b;
};
const img = (n: number, type = "image/jpeg", headers: Record<string, string> = {}) =>
  new Response(bytes(n, type), { status: 200, headers: { "content-type": type, ...headers } });

describe("uploadFromUrl", () => {
  it("downloads an image and stores it under a content-hash key", async () => {
    const upload = vi.fn(async (_b: Buffer, key: string) => `https://cdn/${key}`);
    const url = await uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => img(32)), upload });
    expect(url).toMatch(/^https:\/\/cdn\/assets\/library\/[0-9a-f]{16}\.jpg$/);
    expect(upload.mock.calls[0][2]).toBe("image/jpeg");
  });

  it("passes a timeout signal to fetch", async () => {
    const fetchImpl = vi.fn(async () => img(32));
    await uploadFromUrl("https://site/a.jpg", { fetchImpl, upload: vi.fn(async () => "u") });
    expect((fetchImpl.mock.calls[0] as unknown as [string, RequestInit])[1].signal).toBeInstanceOf(AbortSignal);
  });

  it("rejects non-images, svg and unknown image types", async () => {
    for (const t of ["text/html", "image/svg+xml", "image/x-icon"]) {
      await expect(uploadFromUrl("https://site/a", { fetchImpl: vi.fn(async () => img(32, t)), upload: vi.fn() }))
        .rejects.toThrow(`unsupported content type: ${t}`);
    }
  });

  it("rejects files over the size limit, by content-length before reading", async () => {
    const res = img(32, "image/jpeg", { "content-length": String(MAX_IMAGE_BYTES + 1) });
    const text = vi.spyOn(res, "arrayBuffer");
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => res), upload: vi.fn() })).rejects.toThrow("image too large");
    expect(text).not.toHaveBeenCalled();
  });

  it("aborts while reading when the body exceeds the limit without content-length", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => img(MAX_IMAGE_BYTES + 1)), upload: vi.fn() }))
      .rejects.toThrow("image too large");
  });

  it("rejects HTTP errors", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => new Response("", { status: 403 })), upload: vi.fn() }))
      .rejects.toThrow("download failed: 403");
  });

  it("rejects content whose bytes do not match the declared type", async () => {
    const fake = new Response(new TextEncoder().encode("<html>not a jpeg at all</html>"), { headers: { "content-type": "image/jpeg" } });
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => fake), upload: vi.fn() }))
      .rejects.toThrow("does not match image/jpeg");
  });

  it.each([
    "file:///etc/passwd", "ftp://x/a.jpg", "http://localhost/a.jpg", "http://127.0.0.1/a.jpg", "http://127.9.9.9/a.jpg",
    "http://[::1]/a.jpg", "http://0.0.0.0/a.jpg", "http://10.1.2.3/a.jpg", "http://172.16.0.1/a.jpg", "http://172.31.255.255/a.jpg",
    "http://192.168.1.1/a.jpg", "http://169.254.169.254/latest/meta-data", "not a url",
  ])("refuses %s without fetching", async (u) => {
    const fetchImpl = vi.fn();
    await expect(uploadFromUrl(u, { fetchImpl, upload: vi.fn() })).rejects.toThrow(/refusing|invalid url/);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("allows public addresses like 172.32.0.1", async () => {
    await expect(uploadFromUrl("http://172.32.0.1/a.jpg", { fetchImpl: vi.fn(async () => img(32)), upload: vi.fn(async () => "u") })).resolves.toBe("u");
  });
});

describe("uploadFromUrl content-type aliases", () => {
  it("accepts image/jpg as image/jpeg", async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
    const fetchImpl = (async () => new Response(jpeg, { status: 200, headers: { "content-type": "image/jpg" } })) as unknown as typeof fetch;
    const upload = vi.fn(async (_b: Buffer, key: string, type: string) => `https://cdn/${key}|${type}`);
    const url = await uploadFromUrl("https://pokerdb.thehendonmob.com/pictures/x.jpg", { fetchImpl, upload });
    expect(url).toMatch(/\.jpg\|image\/jpeg$/);
  });
});
