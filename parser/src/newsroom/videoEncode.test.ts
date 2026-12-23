import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeArgs, encodeVideo, makePoster, parseProbe, posterArgs, readManifest, renditionsFor } from "./videoEncode";

// a fake ffmpeg/ffprobe: succeeds and writes no frame (what a seek past the end can do) unless `fail` is set
const fake = vi.hoisted(() => ({ fail: undefined as Error | undefined, probe: "" }));
vi.mock("child_process", () => ({
  execFile: (file: string, ...rest: unknown[]) => {
    const done = rest.at(-1) as (e: Error | null, out?: object) => void; // options are not always passed
    if (file === "ffmpeg" && fake.fail) done(fake.fail);
    else done(null, { stdout: file === "ffprobe" ? fake.probe : "", stderr: "" });
  },
}));
afterEach(() => void (fake.fail = undefined));

const probe = (w: number, h: number, over: { audio?: boolean; rotation?: number; duration?: string } = {}) => ({
  streams: [
    { codec_type: "video", width: w, height: h, ...(over.rotation ? { side_data_list: [{ rotation: over.rotation }] } : {}) },
    ...(over.audio === false ? [] : [{ codec_type: "audio" }]),
  ],
  format: { duration: over.duration ?? "600.4" },
});

describe("parseProbe", () => {
  it("size and whole seconds", () => expect(parseProbe(probe(2560, 1440))).toEqual({ width: 2560, height: 1440, durationSec: 600 }));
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
  const args = encodeArgs("/in.mov", "/out/1080.mp4", renditionsFor(1080)[0]).join(" ");
  for (const part of ["-crf 21", "-maxrate 5M", "scale=1920:1080", "format=yuv420p", "-fpsmax 60", "-b:a 128k", "-movflags +faststart"]) expect(args).toContain(part);
  expect(encodeArgs("/in.mov", "/o.mp4", renditionsFor(720)[0]).join(" ")).toContain("-crf 22 -maxrate 2500k");
});

it("posterArgs: a frame of a video, or a picture as is", () => {
  expect(posterArgs("/v.mp4", "/p.jpg", 12.5).slice(0, 5)).toEqual(["-y", "-ss", "12.5", "-i", "/v.mp4"]);
  expect(posterArgs("/a.png", "/p.jpg").slice(0, 3)).toEqual(["-y", "-i", "/a.png"]);
});

it("makePoster: a poster of an earlier run is not a new frame", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "poster-"));
  fs.writeFileSync(path.join(dir, "poster.jpg"), "old");
  await expect(makePoster("/v.mp4", dir, 100)).rejects.toThrow("no frame at 100 s: is it past the end of the video?");
  // the earlier cover stays: a failed run breaks nothing
  expect(fs.readFileSync(path.join(dir, "poster.jpg"), "utf8")).toBe("old");
  fs.rmSync(dir, { recursive: true });
});

it("encodeVideo: an interrupted re-run leaves only the poster in the manifest", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "encode-"));
  const old = { durationSec: 9, width: 1920, height: 1080, files: { "1080": "/old/1080.mp4" }, poster: "/old/poster.jpg" };
  fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(old));
  fake.probe = JSON.stringify(probe(1920, 1080));
  fake.fail = new Error("interrupted");
  await expect(encodeVideo("/in.mov", dir)).rejects.toThrow("interrupted");
  expect(readManifest(dir)).toEqual({ poster: "/old/poster.jpg" });
  fs.rmSync(dir, { recursive: true });
});

it.each([
  [12.5, "no frame at 12.5 s: is it past the end of the video?"],
  [undefined, "cannot read the picture /in.png"],
])("makePoster: a readable message when ffmpeg fails (at %s)", async (at, message) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "poster-"));
  const cause = new Error("Command failed: ffmpeg …");
  fake.fail = cause;
  await expect(makePoster("/in.png", dir, at)).rejects.toMatchObject({ message, cause });
  fs.rmSync(dir, { recursive: true });
});
