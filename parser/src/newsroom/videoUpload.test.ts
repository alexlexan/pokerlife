import { mkdtempSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { describe, expect, it, vi } from "vitest";
import { deleteVideoFiles, uploadVideoDir, videoKeyOf } from "./videoUpload";

const PUBLIC = "https://cdn.example";
function folder(manifest: Record<string, unknown> = {}) {
  const dir = mkdtempSync(join(tmpdir(), "nr-video-"));
  for (const [n, body] of [["1080.mp4", "big"], ["poster.jpg", "pic"]]) writeFileSync(join(dir, n), body);
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({
    durationSec: 20, width: 1920, height: 1080, files: { "1080": join(dir, "1080.mp4") }, poster: join(dir, "poster.jpg"), ...manifest,
  }));
  return dir;
}

describe("uploadVideoDir", () => {
  it("names files by content and returns the API's fields", async () => {
    const put = vi.fn(async (_file: string, _key: string, _type: string) => {});
    const out = await uploadVideoDir(folder(), "final-table", "ru", { size: async () => null, put, publicUrl: `${PUBLIC}/` });
    expect(out).toEqual({
      durationSec: 20, width: 1920, height: 1080,
      url1080: expect.stringMatching(/^https:\/\/cdn\.example\/assets\/learn\/final-table\/ru\/[0-9a-f]{12}-1080\.mp4$/),
      url720: null,
      posterUrl: expect.stringMatching(/\/[0-9a-f]{12}-poster\.jpg$/),
    });
    expect(put.mock.calls.map((c) => c[2])).toEqual(["video/mp4", "image/jpeg"]);
  });
  it("skips a file that is already there with the same size", async () => {
    const put = vi.fn(async () => {});
    await uploadVideoDir(folder(), "a", "ru", { size: async () => 3, put, publicUrl: PUBLIC });
    expect(put).not.toHaveBeenCalled();
  });
  it("a folder with only a new cover returns only posterUrl", async () => {
    const dir = folder();
    writeFileSync(join(dir, "manifest.json"), JSON.stringify({ poster: join(dir, "poster.jpg") }));
    const out = await uploadVideoDir(dir, "a", "ru", { size: async () => null, put: async () => {}, publicUrl: PUBLIC });
    expect(Object.keys(out)).toEqual(["posterUrl"]);
  });
  it("refuses a folder whose encode did not finish, before any S3 call", async () => {
    const size = vi.fn(async () => null);
    const put = vi.fn(async () => {});
    const dir = folder({ encoding: true });
    await expect(uploadVideoDir(dir, "a", "ru", { size, put, publicUrl: PUBLIC })).rejects.toThrow(
      `the encode in ${dir} did not finish: run videos encode again`,
    );
    expect(size).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
  it("refuses a bad slug, a bad language and an empty folder", async () => {
    const deps = { size: async () => null, put: async () => {}, publicUrl: PUBLIC };
    await expect(uploadVideoDir(folder(), "../x", "ru", deps)).rejects.toThrow(/slug/);
    await expect(uploadVideoDir(folder(), "a", "de", deps)).rejects.toThrow(/ru \| en/);
    await expect(uploadVideoDir(mkdtempSync(join(tmpdir(), "nr-video-")), "a", "ru", deps)).rejects.toThrow(/manifest/);
  });
});

describe("deleting", () => {
  it("only keys under assets/learn/ on our CDN", () => {
    expect(videoKeyOf(`${PUBLIC}/assets/learn/a/ru/1.mp4`, PUBLIC)).toBe("assets/learn/a/ru/1.mp4");
    for (const u of [`${PUBLIC}/assets/media/a.mp4`, "https://evil.com/assets/learn/a.mp4", `${PUBLIC}/assets/learn/../media/a.mp4`]) expect(videoKeyOf(u, PUBLIC)).toBeNull();
  });
  it("without S3_PUBLIC_URL reports every file and deletes nothing", async () => {
    const del = vi.fn(async () => {});
    const urls = [`${PUBLIC}/assets/learn/a/ru/1.mp4`, `${PUBLIC}/assets/media/a.mp4`];
    expect(await deleteVideoFiles(urls, { del, publicUrl: undefined })).toEqual({ deleted: [], failed: urls });
    expect(del).not.toHaveBeenCalled();
  });
  it("reports what could not be deleted instead of failing", async () => {
    const del = vi.fn(async (key: string) => { if (key.endsWith("2.mp4")) throw new Error("down"); });
    const u = (n: number) => `${PUBLIC}/assets/learn/a/ru/${n}.mp4`;
    expect(await deleteVideoFiles([u(1), u(2), "https://evil.com/x"], { del, publicUrl: PUBLIC })).toEqual({ deleted: [u(1)], failed: [u(2), "https://evil.com/x"] });
  });
});
