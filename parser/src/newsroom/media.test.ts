// parser/src/newsroom/media.test.ts
import { describe, it, expect, vi } from "vitest";
import { uploadFromUrl, MAX_IMAGE_BYTES } from "./media";

const img = (bytes: number, type = "image/jpeg") =>
  new Response(new Uint8Array(bytes), { status: 200, headers: { "content-type": type } });

describe("uploadFromUrl", () => {
  it("downloads an image and stores it under a content-hash key", async () => {
    const upload = vi.fn(async (_b: Buffer, key: string) => `https://cdn/${key}`);
    const url = await uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => img(10)), upload });
    expect(url).toMatch(/^https:\/\/cdn\/assets\/library\/[0-9a-f]{16}\.jpg$/);
    expect(upload.mock.calls[0][2]).toBe("image/jpeg");
  });

  it("rejects non-images", async () => {
    await expect(uploadFromUrl("https://site/a", { fetchImpl: vi.fn(async () => img(10, "text/html")), upload: vi.fn() }))
      .rejects.toThrow("not an image: text/html");
  });

  it("rejects files over the size limit", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => img(MAX_IMAGE_BYTES + 1)), upload: vi.fn() }))
      .rejects.toThrow("image too large");
  });

  it("rejects HTTP errors", async () => {
    await expect(uploadFromUrl("https://site/a.jpg", { fetchImpl: vi.fn(async () => new Response("", { status: 403 })), upload: vi.fn() }))
      .rejects.toThrow("download failed: 403");
  });
});
