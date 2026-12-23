import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeArgs, encodeVideo, makePoster, parseProbe, posterArgs, readManifest, renditionsFor } from "./videoEncode";
import { uploadVideoDir } from "./videoUpload";

// a fake ffmpeg/ffprobe. ffmpeg succeeds and writes no frame (what a seek past the end can do) unless `write` or `fail`
// is set; ffprobe answers `probe` for a source and `outSec` for an encoded file
const fake = vi.hoisted(() => ({ fail: undefined as Error | undefined, probe: "", outSec: "600", write: false }));
vi.mock("child_process", () => ({
  execFile: (file: string, args: string[], ...rest: unknown[]) => {
    const done = rest.at(-1) as (e: Error | null, out?: object) => void; // options are not always passed
    const last = args.at(-1)!;
    if (file === "ffprobe") {
      const stdout = last.endsWith(".new.mp4") ? JSON.stringify({ streams: [{ codec_type: "video", duration: fake.outSec }] }) : fake.probe;
      return done(null, { stdout, stderr: "" });
    }
    if (fake.fail) return done(fake.fail);
    if (fake.write) fs.writeFileSync(last, "new");
    done(null, { stdout: "", stderr: "" });
  },
}));

const made: string[] = [];
/** A fresh folder with a source file in it. */
const tmp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "video-"));
  made.push(dir);
  const src = path.join(dir, "source.mov");
  fs.writeFileSync(src, "source");
  return { dir, src };
};
afterEach(() => {
  Object.assign(fake, { fail: undefined, probe: "", outSec: "600", write: false });
  for (const dir of made.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

const probe = (w: number, h: number, over: { audio?: boolean; rotation?: number; duration?: string } = {}) => ({
  streams: [
    { codec_type: "video", width: w, height: h, ...(over.rotation ? { side_data_list: [{ rotation: over.rotation }] } : {}) },
    ...(over.audio === false ? [] : [{ codec_type: "audio" }]),
  ],
  format: { duration: over.duration ?? "600.4" },
});

describe("parseProbe", () => {
  it("size and whole seconds", () =>
    expect(parseProbe(probe(2560, 1440))).toEqual({ width: 2560, height: 1440, durationSec: 600, audio: 0, rgb: false }));
  const picture = { codec_type: "video", width: 600, height: 600, disposition: { attached_pic: 1 } };
  const video = { codec_type: "video", width: 1920, height: 1080 };
  const sound = (def: number) => ({ codec_type: "audio", disposition: { default: def } });
  const of = (...streams: object[]) => parseProbe({ streams, format: { duration: "10" } });
  it("an attached cover is not the video", () => expect(of(picture, video, sound(1)).width).toBe(1920));
  it("the default audio track, otherwise the first", () => {
    expect(of(video, sound(0), sound(1)).audio).toBe(1);
    expect(of(video, sound(0), sound(0)).audio).toBe(0);
  });
  it.each(["gbrp", "rgb24", "bgr0", "argb"])("an RGB source (%s)", (pix_fmt) => expect(of({ ...video, pix_fmt }, sound(1)).rgb).toBe(true));
  it.each(["smpte2084", "arib-std-b67"])("refuses HDR (%s)", (color_transfer) =>
    expect(() => of({ ...video, color_transfer }, sound(1))).toThrow("HDR video: export it as SDR (Rec. 709)"));
  it("takes a 2 % deviation from 16:9", () => expect(parseProbe(probe(1920, 1088)).height).toBe(1088));
  it.each([
    [probe(1080, 1920), /16:9/],
    [probe(1920, 1080, { rotation: -90 }), /16:9/],
    [probe(1440, 1080), /16:9/],
    [probe(854, 480), /720p/],
    [probe(1920, 1080, { audio: false }), /audio/],
    [probe(1920, 1080, { duration: "0.4" }), /duration/],
    [{ streams: [], format: {} }, /video/],
  ])("refuses a wrong file %#", (p, message) => expect(() => parseProbe(p)).toThrow(message));
});

describe("renditionsFor", () => {
  it("never enlarges the picture", () => {
    expect(renditionsFor(1440).map((r) => r.name)).toEqual(["1080", "720"]);
    expect(renditionsFor(1080).map((r) => r.name)).toEqual(["1080", "720"]);
    expect(renditionsFor(900).map((r) => r.name)).toEqual(["720"]);
    expect(renditionsFor(720).map((r) => r.name)).toEqual(["720"]);
  });
});

it("encodeArgs: the spec's bitrates, web-ready file", () => {
  const plain = { audio: 0, rgb: false };
  const args = encodeArgs("/in.mov", "/out/1080.mp4", renditionsFor(1080)[0], plain).join(" ");
  for (const part of ["-crf 21", "-maxrate 5M", "scale=1920:1080", "format=yuv420p", "-fpsmax 60", "-b:a 128k", "-movflags +faststart"]) expect(args).toContain(part);
  for (const part of ["-map 0:V:0 -map 0:a:0", "bwdif=mode=send_frame:deint=interlaced,scale=", "out_range=tv", "-map_chapters -1"]) expect(args).toContain(part);
  expect(args).not.toContain("out_color_matrix");
  expect(encodeArgs("/in.mov", "/o.mp4", renditionsFor(720)[0], plain).join(" ")).toContain("-crf 22 -maxrate 2500k");
  const other = encodeArgs("/in.mov", "/o.mp4", renditionsFor(720)[0], { audio: 1, rgb: true }).join(" ");
  expect(other).toContain("-map 0:a:1");
  expect(other).toContain("out_color_matrix=bt709");
});

it("posterArgs: a frame of a video, or a picture as is", () => {
  expect(posterArgs("/v.mp4", "/p.jpg", 12.5).slice(0, 5)).toEqual(["-y", "-ss", "12.5", "-i", "/v.mp4"]);
  expect(posterArgs("/a.png", "/p.jpg").slice(0, 3)).toEqual(["-y", "-i", "/a.png"]);
  expect(posterArgs("/a.png", "/p.jpg").join(" ")).toContain("bwdif=mode=send_frame:deint=interlaced,scale=");
});

it("makePoster: a poster of an earlier run is not a new frame", async () => {
  const { dir, src } = tmp();
  fs.writeFileSync(path.join(dir, "poster.jpg"), "old");
  await expect(makePoster(src, dir, 100)).rejects.toThrow("no frame at 100 s: is it past the end of the video?");
  // the earlier cover stays: a failed run breaks nothing
  expect(fs.readFileSync(path.join(dir, "poster.jpg"), "utf8")).toBe("old");
});

it("encodeVideo: an interrupted re-run leaves the poster and the unfinished mark", async () => {
  const { dir, src } = tmp();
  const old = { durationSec: 9, width: 1920, height: 1080, files: { "1080": "/old/1080.mp4" }, poster: "/old/poster.jpg" };
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(old));
  fake.probe = JSON.stringify(probe(1920, 1080));
  fake.fail = new Error("interrupted");
  await expect(encodeVideo(src, dir)).rejects.toThrow("interrupted");
  expect(readManifest(dir)).toEqual({ poster: "/old/poster.jpg", encoding: true });
});

it("an interrupted re-encode is not uploaded, not even its old poster", async () => {
  const { dir, src } = tmp();
  const poster = path.join(dir, "poster.jpg");
  fs.writeFileSync(poster, "old");
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify({ durationSec: 9, files: { "1080": "/old/1080.mp4" }, poster }));
  fake.probe = JSON.stringify(probe(1920, 1080));
  fake.fail = new Error("interrupted");
  await expect(encodeVideo(src, dir)).rejects.toThrow("interrupted");
  const deps = { size: vi.fn(async () => null), put: vi.fn(async () => {}), publicUrl: "https://cdn.example" };
  const refusal = `the encode in ${dir} is still running or was interrupted: wait for it; run it again only if it is no longer running`;
  await expect(uploadVideoDir(dir, "a", "ru", deps)).rejects.toThrow(refusal);
  // a new cover does not finish the encode
  Object.assign(fake, { fail: undefined, write: true });
  await makePoster(src, dir);
  expect(readManifest(dir).encoding).toBe(true);
  await expect(uploadVideoDir(dir, "a", "ru", deps)).rejects.toThrow(refusal);
  expect(deps.size).not.toHaveBeenCalled();
  expect(deps.put).not.toHaveBeenCalled();
  // the next encode that succeeds removes the mark
  expect(await encodeVideo(src, dir)).not.toHaveProperty("encoding");
  expect(readManifest(dir)).not.toHaveProperty("encoding");
  expect(readManifest(dir).poster).toBe(poster);
});

it("encodeVideo: the files get their names once they are as long as the source", async () => {
  const { dir, src } = tmp();
  Object.assign(fake, { probe: JSON.stringify(probe(1920, 1080)), outSec: "598.5", write: true });
  await encodeVideo(src, dir);
  expect(readManifest(dir).files).toEqual({ "1080": path.join(dir, "1080.mp4"), "720": path.join(dir, "720.mp4") });
  expect(fs.readdirSync(dir).sort()).toEqual(["1080.mp4", "720.mp4", "manifest.json", "source.mov"]);
});

it("encodeVideo: refuses a result shorter than the source", async () => {
  const { dir, src } = tmp();
  Object.assign(fake, { probe: JSON.stringify(probe(1920, 1080, { duration: "10" })), outSec: "5.0", write: true });
  await expect(encodeVideo(src, dir)).rejects.toThrow(
    "1080.mp4 is 5 s long, the source's picture is 10 s: the source file is damaged or incomplete",
  );
  expect(readManifest(dir)).toEqual({ encoding: true });
  expect(fs.readdirSync(dir).sort()).toEqual(["manifest.json", "source.mov"]);
});

const inside = "the source is inside --out under a name this command writes: choose another folder";

it.each(["1080.mp4", "720.mp4", "1080.new.mp4", "720.new.mp4"])("encodeVideo: never overwrites the source (%s)", async (name) => {
  const { dir, src } = tmp();
  fs.symlinkSync(src, path.join(dir, name)); // another path to the same file
  Object.assign(fake, { probe: JSON.stringify(probe(1920, 1080)), write: true });
  await expect(encodeVideo(src, dir)).rejects.toThrow(inside);
  expect(fs.readFileSync(src, "utf8")).toBe("source");
  expect(fs.existsSync(path.join(dir, "manifest.json"))).toBe(false);
});

it.each(["poster.jpg", "poster.new.jpg"])("makePoster: never overwrites the source (%s)", async (name) => {
  const { dir, src } = tmp();
  fs.linkSync(src, path.join(dir, name));
  fake.write = true;
  await expect(makePoster(src, dir)).rejects.toThrow(inside);
  expect(fs.readFileSync(src, "utf8")).toBe("source");
});

it("makePoster: a frame of the folder's own 1080.mp4 is fine", async () => {
  const { dir } = tmp();
  fs.writeFileSync(path.join(dir, "1080.mp4"), "video");
  fake.write = true;
  expect((await makePoster(path.join(dir, "1080.mp4"), dir, 1)).poster).toBe(path.join(dir, "poster.jpg"));
});

it("a missing source", async () => {
  const { dir } = tmp();
  const gone = path.join(dir, "gone.mov");
  await expect(encodeVideo(gone, dir)).rejects.toThrow(`no such file: ${gone}`);
  await expect(makePoster(gone, dir, 1)).rejects.toThrow(`no such file: ${gone}`);
});

it.each([
  [12.5, "no frame at 12.5 s: is it past the end of the video?"],
  [undefined, "cannot read the picture"],
])("makePoster: ffmpeg's last words, not its command line (at %s)", async (at, hint) => {
  const { dir, src } = tmp();
  const stderr = "first\n\nError opening input: Invalid data\nError opening input files\n\n";
  const cause = Object.assign(new Error("Command failed: ffmpeg -y …"), { stderr });
  fake.fail = cause;
  const message = `${at === undefined ? `${hint} ${src}` : hint}\nError opening input: Invalid data\nError opening input files`;
  await expect(makePoster(src, dir, at)).rejects.toMatchObject({ message, cause });
});

/** A 9 s file whose picture says its own length (`video`: fields of the video stream). */
const soundTail = (video: object) =>
  JSON.stringify({ streams: [{ codec_type: "video", width: 1920, height: 1080, ...video }, { codec_type: "audio" }], format: { duration: "9" } });

it.each([
  ["the stream's duration", { duration: "5.000000" }, "5"],
  ["MKV's tag", { tags: { DURATION: "00:00:05.000000000" } }, "5"],
  ["a late picture: the result is longer", { duration: "5.000000" }, "9"],
])("encodeVideo: sound past the picture is not damage (%s)", async (_case, video, outSec) => {
  const { dir, src } = tmp();
  Object.assign(fake, { probe: soundTail(video), outSec, write: true });
  await encodeVideo(src, dir);
  // the manifest keeps the file's length
  expect(readManifest(dir).durationSec).toBe(9);
});

it.each([
  ["stream", { duration: "10.000000" }],
  ["tag", { tags: { DURATION: "00:00:10.000000000" } }],
])("encodeVideo: a picture shorter than the source's %s is refused", async (_case, video) => {
  const { dir, src } = tmp();
  Object.assign(fake, { probe: soundTail(video), outSec: "5.0", write: true });
  await expect(encodeVideo(src, dir)).rejects.toThrow("1080.mp4 is 5 s long, the source's picture is 10 s: the source file is damaged or incomplete");
});
