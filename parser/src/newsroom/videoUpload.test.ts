import { mkdtempSync, renameSync, utimesSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { createHash } from "crypto";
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
      `the encode in ${dir} is still running or was interrupted: wait for it; run it again only if it is no longer running`,
    );
    expect(size).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });
  const keysOf = async (dir: string) => {
    const put = vi.fn(async (_file: string, _key: string, _type: string) => {});
    await uploadVideoDir(dir, "a", "ru", { size: async () => null, put, publicUrl: PUBLIC });
    return put.mock.calls.map(([file, key]) => [file, key]);
  };
  it("the same content gets the same key, other content another one", async () => {
    const [first, same, other] = [folder(), folder(), folder()];
    writeFileSync(join(other, "1080.mp4"), "BIG");
    const [[, key]] = await keysOf(first);
    expect((await keysOf(same))[0][1]).toBe(key);
    expect((await keysOf(other))[0][1]).not.toBe(key);
  });
  it("uploads again over a file of another size", async () => {
    const put = vi.fn(async () => {});
    await uploadVideoDir(folder(), "a", "ru", { size: async () => 2, put, publicUrl: PUBLIC });
    expect(put).toHaveBeenCalledTimes(2);
  });
  it("sends each rendition from its own file", async () => {
    const dir = folder();
    const file = (name: string) => join(dir, name);
    writeFileSync(file("720.mp4"), "small");
    writeFileSync(file("manifest.json"), JSON.stringify({ files: { "1080": file("1080.mp4"), "720": file("720.mp4") }, poster: file("poster.jpg") }));
    const key = (body: string, suffix: string) => `assets/learn/a/ru/${createHash("sha256").update(body).digest("hex").slice(0, 12)}-${suffix}`;
    expect(await keysOf(dir)).toEqual([
      [file("1080.mp4"), key("big", "1080.mp4")],
      [file("720.mp4"), key("small", "720.mp4")],
      [file("poster.jpg"), key("pic", "poster.jpg")],
    ]);
  });
  const then = new Date("2026-01-01T00:00:00Z");
  it.each([
    ["its size", (file: string) => { writeFileSync(file, "longer"); utimesSync(file, then, then); }],
    ["its time", (file: string) => utimesSync(file, then, new Date("2026-01-02T00:00:00Z"))],
    ["the file itself", (file: string) => { writeFileSync(`${file}.new`, "BIG"); utimesSync(`${file}.new`, then, then); renameSync(`${file}.new`, file); }],
  ])("refuses a file that changed during the upload: %s", async (_what, change) => {
    const dir = folder();
    const video = join(dir, "1080.mp4");
    utimesSync(video, then, then);
    const put = vi.fn(async (file: string) => { if (file === video) change(file); });
    await expect(uploadVideoDir(dir, "a", "ru", { size: async () => null, put, publicUrl: PUBLIC })).rejects.toThrow(
      `${video} changed during the upload: run the upload again`,
    );
  });
  it.each(["a/b", "A", "a b", "a-"])("refuses the slug %s", async (slug) => {
    const put = vi.fn(async () => {});
    await expect(uploadVideoDir(folder(), slug, "ru", { size: async () => null, put, publicUrl: PUBLIC })).rejects.toThrow(/slug/);
    expect(put).not.toHaveBeenCalled();
  });
  it.each(["RU", "../en"])("refuses the language %s", async (lang) => {
    const put = vi.fn(async () => {});
    await expect(uploadVideoDir(folder(), "a", lang, { size: async () => null, put, publicUrl: PUBLIC })).rejects.toThrow(/ru \| en/);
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
  it("a foreign host as long as ours does not pass", () => {
    expect(videoKeyOf("https://bad.example/assets/learn/a/ru/1.mp4", PUBLIC)).toBeNull();
  });
  it.each([
    "assets/learn/a/ru/1.mp4?v=2",
    "assets/learn/a/ru/1.mp4#t=1",
    "assets/learn/a/ru/%2e1.mp4",
    "assets/learn//a/ru/1.mp4",
    "assets/learn/a/ru//1.mp4",
    "assets/learn/a/de/1.mp4",
    "assets/learn/a/ru/..",
    "assets/learn-other/ru/a.mp4",
  ])("refuses %s", (path) => {
    expect(videoKeyOf(`${PUBLIC}/${path}`, PUBLIC)).toBeNull();
  });
  it("sends del only the keys that are ours", async () => {
    const del = vi.fn(async (_key: string) => {});
    const ok = `${PUBLIC}/assets/learn/a-1/en/0a-1080.mp4`;
    const bad = [`${ok}?v=2`, `${PUBLIC}/assets/media/a.mp4`, "https://evil.com/assets/learn/a/en/1.mp4"];
    expect(await deleteVideoFiles([...bad, ok], { del, publicUrl: PUBLIC })).toEqual({ deleted: [ok], failed: bad });
    expect(del.mock.calls).toEqual([["assets/learn/a-1/en/0a-1080.mp4"]]);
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
