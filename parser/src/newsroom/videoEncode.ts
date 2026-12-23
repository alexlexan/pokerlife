// parser/src/newsroom/videoEncode.ts — a teaching video for the site with the Mac's ffmpeg: checks the source, makes
// the 1080p and 720p MP4s and the poster in one folder with manifest.json (videoUpload.ts uploads that folder).
import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";

const exec = promisify(execFile);

type Probe = {
  streams?: { codec_type?: string; width?: number; height?: number; side_data_list?: { rotation?: number }[] }[];
  format?: { duration?: string };
};
export type SourceInfo = { width: number; height: number; durationSec: number };
export type Rendition = { name: "1080" | "720"; width: number; height: number; crf: number; maxrate: string; bufsize: string };
/** Present keys only: `videos poster` alone (a new cover) leaves the video part out. */
export type Manifest = { durationSec?: number; width?: number; height?: number; files?: { "1080"?: string; "720"?: string }; poster?: string };

const RENDITIONS: readonly Rendition[] = [
  { name: "1080", width: 1920, height: 1080, crf: 21, maxrate: "5M", bufsize: "10M" },
  { name: "720", width: 1280, height: 720, crf: 22, maxrate: "2500k", bufsize: "5M" },
];

/** The renditions of a source `height` high; the picture is never enlarged. */
export const renditionsFor = (height: number) => RENDITIONS.filter((r) => r.height <= height);

/** ffprobe JSON → size and length; throws when the site cannot take the file. */
export function parseProbe(p: Probe): SourceInfo {
  const v = p.streams?.find((s) => s.codec_type === "video");
  if (!v?.width || !v.height) throw new Error("no video in the file");
  const turned = v.side_data_list?.some((d) => Math.abs(d.rotation ?? 0) % 180 === 90) ?? false;
  const [width, height] = turned ? [v.height, v.width] : [v.width, v.height];
  if (Math.abs(width / height / (16 / 9) - 1) > 0.02) throw new Error(`the video must be 16:9, got ${width}×${height}`);
  if (height < 720) throw new Error(`the video must be at least 720p, got ${width}×${height}`);
  if (!p.streams?.some((s) => s.codec_type === "audio")) throw new Error("no audio in the file");
  const durationSec = Math.round(Number(p.format?.duration));
  if (!(durationSec > 0)) throw new Error("cannot read the duration");
  return { width, height, durationSec };
}

export const encodeArgs = (src: string, out: string, r: Rendition): string[] => [
  "-y", "-i", src, "-map", "0:v:0", "-map", "0:a:0",
  "-vf", `scale=${r.width}:${r.height}:flags=lanczos,setsar=1,format=yuv420p`,
  "-c:v", "libx264", "-preset", "medium", "-crf", String(r.crf), "-maxrate", r.maxrate, "-bufsize", r.bufsize,
  // a key frame every 2 s: seeking to a chapter lands on it at once
  "-fpsmax", "60", "-force_key_frames", "expr:gte(t,n_forced*2)",
  "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-map_metadata", "-1", "-movflags", "+faststart", out,
];

export const posterArgs = (src: string, out: string, at?: number): string[] => [
  "-y", ...(at === undefined ? [] : ["-ss", String(at)]), "-i", src, "-frames:v", "1",
  "-vf", "scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720", "-q:v", "3", out,
];

const ffmpeg = (args: string[]) => exec("ffmpeg", ["-hide_banner", "-loglevel", "error", ...args], { maxBuffer: 16 * 1024 * 1024 });

/** The CLI runs from parser/, so a relative path would point to the wrong place. */
export function absolutePath(name: string, p: string): string {
  if (!path.isAbsolute(p)) throw new Error(`${name} must be an absolute path (got ${p})`);
  return p;
}

export function readManifest(dir: string): Manifest {
  const file = path.join(dir, "manifest.json");
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Manifest) : {};
}
const saveManifest = (dir: string, m: Manifest) => fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(m, null, 2));
function writeManifest(dir: string, m: Manifest): Manifest {
  const all = { ...readManifest(dir), ...m };
  saveManifest(dir, all);
  return all;
}

export async function encodeVideo(src: string, dir: string): Promise<Manifest> {
  const { stdout } = await exec("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", src]);
  const info = parseProbe(JSON.parse(stdout) as Probe);
  fs.mkdirSync(dir, { recursive: true });
  const renditions = renditionsFor(info.height);
  const files: Manifest["files"] = {};
  // the MP4s are about to be overwritten: forget the video of an earlier run, keep its poster
  const { poster } = readManifest(dir);
  saveManifest(dir, { poster });
  for (const r of renditions) {
    const out = path.join(dir, `${r.name}.mp4`);
    await ffmpeg(encodeArgs(src, out, r));
    files[r.name] = out;
  }
  // the video keys are written only here, so an interrupted run leaves no manifest that points at half a file
  return writeManifest(dir, { durationSec: info.durationSec, width: renditions[0].width, height: renditions[0].height, files });
}

/** The cover from a frame of a video (`at` seconds) or from a picture. */
export async function makePoster(src: string, dir: string, at?: number): Promise<Manifest> {
  fs.mkdirSync(dir, { recursive: true });
  const poster = path.join(dir, "poster.jpg");
  // a new name first: the poster.jpg of an earlier run must not count as this run's frame
  const fresh = path.join(dir, "poster.new.jpg");
  fs.rmSync(fresh, { force: true });
  try {
    await ffmpeg(posterArgs(src, fresh, at));
    if (!fs.existsSync(fresh)) throw new Error("ffmpeg wrote no frame");
  } catch (cause) {
    const message = at === undefined ? `cannot read the picture ${src}` : `no frame at ${at} s: is it past the end of the video?`;
    throw new Error(message, { cause });
  }
  fs.renameSync(fresh, poster);
  return writeManifest(dir, { poster });
}
