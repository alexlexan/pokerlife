// parser/src/telegram/channel.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import * as fs from "fs";

const transcribeFile = vi.fn();
vi.mock("../transcribe", () => ({
  transcribeFile: (p: string) => transcribeFile(p),
  isAudioVideo: (ext: string) => ext === ".mp4" || ext === ".ogg",
  transcriptionEnabled: () => transcriptionOn,
}));
let transcriptionOn = true;
const uploadMedia = vi.fn();
vi.mock("../lib/s3", () => ({ uploadMedia: (...a: unknown[]) => uploadMedia(...a) }));

import { buildRichMarkdown, downloadMedia, isVoiceMsg } from "./channel";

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

  it("a link preview is not media and not a failure", async () => {
    const dl = vi.fn(async () => { throw new Error("Cannot download media of type MessageMediaWebPage"); });
    const res = await downloadMedia({ downloadMedia: dl } as never, { id: 906, media: { className: "MessageMediaWebPage" } } as never, "chan");
    expect(res).toEqual({ mediaUrls: [] });
    expect(dl).not.toHaveBeenCalled();
  });

  it("transcription paused → media stored, no transcription call", async () => {
    transcriptionOn = false;
    try {
      const res = await downloadMedia(client(async () => MP4), message(907), "chan");
      expect(res).toEqual({ mediaUrls: ["https://cdn/x.mp4"] });
      expect(transcribeFile).not.toHaveBeenCalled();
    } finally {
      transcriptionOn = true;
    }
  });
});

describe("isVoiceMsg", () => {
  const doc = (attrs: unknown[]) => ({ media: { className: "MessageMediaDocument", document: { attributes: attrs } } }) as never;
  it("voice message", () => expect(isVoiceMsg(doc([{ className: "DocumentAttributeAudio", voice: true }]))).toBe(true));
  it("audio file is not voice", () => expect(isVoiceMsg(doc([{ className: "DocumentAttributeAudio", voice: false }]))).toBe(false));
  it("video / no media", () => {
    expect(isVoiceMsg(doc([{ className: "DocumentAttributeVideo" }]))).toBe(false);
    expect(isVoiceMsg({ id: 1 } as never)).toBe(false);
  });
});

describe("buildRichMarkdown", () => {
  const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  const text = (t: string) => ({ className: "PageBlockParagraph", text: { className: "TextPlain", text: t } });
  const photo = (id: number) => ({ className: "PageBlockPhoto", photoId: BigInt(id) });
  const video = (id: number) => ({ className: "PageBlockVideo", videoId: BigInt(id) });
  const rich = (blocks: unknown[]) => ({ blocks, photos: [{ id: 1n, kind: "photo" }, { id: 2n, kind: "photo" }], documents: [{ id: 7n, kind: "video" }, { id: 8n, kind: "video" }] });
  const tg = () => client(async function (m: { kind: string }) { return m.kind === "photo" ? JPG : MP4; } as never);

  beforeEach(() => {
    uploadMedia.mockReset().mockImplementation(async (_b: Buffer, _c: string, name: string, ext: string) => `https://cdn/${name}${ext}`);
  });

  it("a video goes to the post's media, the text stays without it", async () => {
    const res = await buildRichMarkdown(tg(), rich([text("one"), video(7), text("two")]), "chan", 5204);
    expect(res).toEqual({ markdown: "one\n\ntwo", mediaUrls: ["https://cdn/5204_v0.mp4"] });
  });

  it("photos stay inline, in order", async () => {
    const res = await buildRichMarkdown(tg(), rich([photo(1), text("one"), photo(2)]), "chan", 5);
    expect(res).toEqual({ markdown: "![](https://cdn/5_0.jpg)\n\none\n\n![](https://cdn/5_1.jpg)", mediaUrls: [] });
  });

  it.each(["PageBlockSlideshow", "PageBlockCollage"])("%s: its photos and videos are both kept", async (className) => {
    const res = await buildRichMarkdown(tg(), rich([{ className, items: [photo(1), video(7), photo(2), video(8)] }]), "chan", 5);
    expect(res).toEqual({ markdown: "![](https://cdn/5_0.jpg)\n![](https://cdn/5_1.jpg)", mediaUrls: ["https://cdn/5_v0.mp4", "https://cdn/5_v1.mp4"] });
  });

  it("a cover is unwrapped", async () => {
    const res = await buildRichMarkdown(tg(), rich([{ className: "PageBlockCover", cover: video(7) }]), "chan", 5);
    expect(res.mediaUrls).toEqual(["https://cdn/5_v0.mp4"]);
  });

  it("a failed video download is reported, so the poll retries it", async () => {
    const res = await buildRichMarkdown(client(async () => { throw new Error("FILE_REFERENCE_EXPIRED"); }), rich([text("one"), video(7)]), "chan", 5);
    expect(res.mediaUrls).toEqual([]);
    expect(res.failed).toMatch(/video 7: FILE_REFERENCE_EXPIRED/);
  });

  it("a block it cannot keep is logged, not dropped silently", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      await buildRichMarkdown(tg(), rich([text("one"), { className: "PageBlockTable" }, { className: "PageBlockDivider" }]), "chan", 5);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0][0]).toMatch(/@chan #5.*PageBlockTable/);
    } finally {
      warn.mockRestore();
    }
  });
});
