// parser/src/telegram/channel.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fs from "fs";

const transcribeFile = vi.fn();
vi.mock("../transcribe", () => ({
  transcribeFile: (p: string) => transcribeFile(p),
  isAudioVideo: (ext: string) => ext === ".mp4" || ext === ".ogg",
}));
const uploadMedia = vi.fn();
vi.mock("../lib/s3", () => ({ uploadMedia: (...a: unknown[]) => uploadMedia(...a) }));

import { downloadMedia } from "./channel";

const MP4 = Buffer.from([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
const client = (impl: () => Promise<unknown>) => ({ downloadMedia: vi.fn(impl) }) as never;
const message = (id: number) => ({ id, media: { className: "MessageMediaDocument" } }) as never;

describe("downloadMedia", () => {
  beforeEach(() => {
    transcribeFile.mockReset();
    uploadMedia.mockReset().mockResolvedValue("https://cdn/x.mp4");
  });

  it("uploads, transcribes from a temp file and removes the temp file", async () => {
    let seen = "";
    transcribeFile.mockImplementation(async (p: string) => { seen = p; expect(fs.existsSync(p)).toBe(true); return "hello"; });
    const res = await downloadMedia(client(async () => MP4), message(901), "chan");
    expect(res).toEqual({ mediaUrls: ["https://cdn/x.mp4"], transcription: "hello" });
    expect(seen).not.toBe("");
    expect(fs.existsSync(seen)).toBe(false);
  });

  it("removes the temp file even when transcription throws", async () => {
    let seen = "";
    transcribeFile.mockImplementation(async (p: string) => { seen = p; throw new Error("whisper down"); });
    const res = await downloadMedia(client(async () => MP4), message(902), "chan");
    expect(res.mediaUrls).toEqual(["https://cdn/x.mp4"]);
    expect(res.failed).toBeUndefined();
    expect(fs.existsSync(seen)).toBe(false);
  });

  it("reports a failed download instead of pretending there was no media", async () => {
    const res = await downloadMedia(client(async () => { throw new Error("FILE_REFERENCE_EXPIRED"); }), message(903), "chan");
    expect(res.mediaUrls).toEqual([]);
    expect(res.failed).toMatch(/FILE_REFERENCE_EXPIRED/);
  });

  it("reports a failed S3 upload", async () => {
    uploadMedia.mockRejectedValue(new Error("s3 503"));
    const res = await downloadMedia(client(async () => MP4), message(904), "chan");
    expect(res.failed).toMatch(/s3 503/);
  });

  it("an empty download is no media, not a failure", async () => {
    const res = await downloadMedia(client(async () => Buffer.alloc(0)), message(905), "chan");
    expect(res).toEqual({ mediaUrls: [] });
  });

  it("no media → nothing to do", async () => {
    expect(await downloadMedia(client(async () => MP4), { id: 1 } as never, "chan")).toEqual({ mediaUrls: [] });
  });
});
