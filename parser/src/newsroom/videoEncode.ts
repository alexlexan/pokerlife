// parser/src/newsroom/videoEncode.ts — a teaching video for the site with the Mac's ffmpeg: checks the source, makes
// the 1080p and 720p MP4s and the poster in one folder with manifest.json (videoUpload.ts uploads that folder).
import { execFile } from "child_process";
import fs from "fs";
import path from "path";
import { promisify } from "util";

const exec = promisify(execFile);

type Probe = {
  streams?: {
    codec_type?: string;
    width?: number;
    height?: number;
    duration?: string;
    tags?: { DURATION?: string };
    pix_fmt?: string;
    color_transfer?: string;
    disposition?: { default?: number; attached_pic?: number };
    side_data_list?: { rotation?: number }[];
  }[];
  format?: { duration?: string };
};
/** `audio`: which audio track to take (index among the audio streams); `rgb`: the source is not YUV. */
export type SourceInfo = { width: number; height: number; durationSec: number; audio: number; rgb: boolean };
export type Rendition = { name: "1080" | "720"; width: number; height: number; crf: number; maxrate: string; bufsize: string };
/**
 * Present keys only: `videos poster` alone (a new cover) leaves the video part out. `encoding`: an encode was started
 * here and has not finished, so nothing may be uploaded from the folder.
 */
export type Manifest = {
  durationSec?: number; width?: number; height?: number; files?: { "1080"?: string; "720"?: string }; poster?: string;
  encoding?: boolean;
};

const RENDITIONS: readonly Rendition[] = [
  { name: "1080", width: 1920, height: 1080, crf: 21, maxrate: "5M", bufsize: "10M" },
  { name: "720", width: 1280, height: 720, crf: 22, maxrate: "2500k", bufsize: "5M" },
];

/** The renditions of a source `height` high; the picture is never enlarged. */
export const renditionsFor = (height: number) => RENDITIONS.filter((r) => r.height <= height);

// PQ and HLG: without tone mapping the picture comes out washed out
const HDR_TRANSFERS = ["smpte2084", "arib-std-b67"];
const RGB_PIX_FMT = /^(gbr|rgb|bgr|argb|abgr|0rgb|0bgr|x2rgb|x2bgr|pal8)/;
// an attached cover is a video stream too
const videoStream = (p: Probe) => p.streams?.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);

/** Length of the picture: sound may run past it. MKV has it only as a tag; the container's length is the last resort. */
function pictureSec(p: Probe): number {
  const v = videoStream(p);
  if (Number(v?.duration) > 0) return Number(v!.duration);
  const t = /^(\d+):(\d+):([\d.]+)$/.exec(v?.tags?.DURATION ?? "");
  return t ? Number(t[1]) * 3600 + Number(t[2]) * 60 + Number(t[3]) : Number(p.format?.duration);
}

/** ffprobe JSON → size and length; throws when the site cannot take the file. */
export function parseProbe(p: Probe): SourceInfo {
  const v = videoStream(p);
  if (!v?.width || !v.height) throw new Error("no video in the file");
  const turned = v.side_data_list?.some((d) => Math.abs(d.rotation ?? 0) % 180 === 90) ?? false;
  const [width, height] = turned ? [v.height, v.width] : [v.width, v.height];
  if (Math.abs(width / height / (16 / 9) - 1) > 0.02) throw new Error(`the video must be 16:9, got ${width}×${height}`);
  if (height < 720) throw new Error(`the video must be at least 720p, got ${width}×${height}`);
  if (HDR_TRANSFERS.includes(v.color_transfer ?? "")) throw new Error("HDR video: export it as SDR (Rec. 709)");
  const tracks = p.streams?.filter((s) => s.codec_type === "audio") ?? [];
  if (!tracks.length) throw new Error("no audio in the file");
  const audio = Math.max(0, tracks.findIndex((s) => s.disposition?.default));
  const durationSec = Math.round(Number(p.format?.duration));
  if (!(durationSec > 0)) throw new Error("cannot read the duration");
  return { width, height, durationSec, audio, rgb: RGB_PIX_FMT.test(v.pix_fmt ?? "") };
}

// only the frames marked as interlaced are touched
const DEINTERLACE = "bwdif=mode=send_frame:deint=interlaced";

export const encodeArgs = (src: string, out: string, r: Rendition, source: Pick<SourceInfo, "audio" | "rgb">): string[] => [
  "-y", "-i", src, "-map", "0:V:0", "-map", `0:a:${source.audio}`,
  // the matrix only for RGB: forced on untagged YUV it shifts the colours
  "-vf", `${DEINTERLACE},scale=${r.width}:${r.height}:flags=lanczos:out_range=tv${source.rgb ? ":out_color_matrix=bt709" : ""},setsar=1,format=yuv420p`,
  "-c:v", "libx264", "-preset", "medium", "-crf", String(r.crf), "-maxrate", r.maxrate, "-bufsize", r.bufsize,
  // a key frame every 2 s: seeking to a chapter lands on it at once
  "-fpsmax", "60", "-force_key_frames", "expr:gte(t,n_forced*2)",
  "-c:a", "aac", "-b:a", "128k", "-ac", "2", "-map_metadata", "-1", "-map_chapters", "-1", "-movflags", "+faststart", out,
];

export const posterArgs = (src: string, out: string, at?: number): string[] => [
  "-y", ...(at === undefined ? [] : ["-ss", String(at)]), "-i", src, "-frames:v", "1",
  "-vf", `${DEINTERLACE},scale=1280:720:force_original_aspect_ratio=increase:flags=lanczos,crop=1280:720`, "-q:v", "3", out,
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

const probeFile = async (file: string): Promise<Probe> =>
  JSON.parse((await exec("ffprobe", ["-v", "error", "-show_streams", "-show_format", "-of", "json", file])).stdout) as Probe;

/** Before anything is written: the source must exist and be none of the files about to be written, by any path. */
function checkSource(src: string, dir: string, targets: string[]) {
  const source = fs.statSync(src, { throwIfNoEntry: false });
  if (!source) throw new Error(`no such file: ${src}`);
  for (const name of targets) {
    const target = fs.statSync(path.join(dir, name), { throwIfNoEntry: false });
    if (target && target.dev === source.dev && target.ino === source.ino) {
      throw new Error("the source is inside --out under a name this command writes: choose another folder");
    }
  }
}

/** ffmpeg exits 0 on a cut-off source, so a rendition must not be shorter than the picture the source declares. */
async function checkLength(file: string, name: string, sourceSec: number) {
  const seconds = Number(videoStream(await probeFile(file))?.duration);
  if (!(seconds >= sourceSec - Math.max(2, sourceSec / 100))) {
    throw new Error(
      `${name} is ${Math.round(seconds)} s long, the source's picture is ${Math.round(sourceSec)} s: the source file is damaged or incomplete`,
    );
  }
}

export async function encodeVideo(src: string, dir: string): Promise<Manifest> {
  checkSource(src, dir, RENDITIONS.flatMap((r) => [`${r.name}.mp4`, `${r.name}.new.mp4`]));
  const probe = await probeFile(src);
  const info = parseProbe(probe);
  fs.mkdirSync(dir, { recursive: true });
  const renditions = renditionsFor(info.height);
  const files: Manifest["files"] = {};
  // the MP4s are about to be replaced: forget the video of an earlier run, keep its poster
  saveManifest(dir, { poster: readManifest(dir).poster, encoding: true });
  for (const r of renditions) {
    const out = path.join(dir, `${r.name}.mp4`);
    const fresh = path.join(dir, `${r.name}.new.mp4`);
    fs.rmSync(fresh, { force: true });
    try {
      await ffmpeg(encodeArgs(src, fresh, r, info));
      await checkLength(fresh, `${r.name}.mp4`, pictureSec(probe));
      fs.renameSync(fresh, out);
    } finally {
      fs.rmSync(fresh, { force: true });
    }
    files[r.name] = out;
  }
  // the video keys are written only here, so an interrupted run leaves no manifest that points at half a file
  const done: Manifest = { ...readManifest(dir), durationSec: info.durationSec, width: renditions[0].width, height: renditions[0].height, files };
  delete done.encoding;
  saveManifest(dir, done);
  return done;
}

/** The end of ffmpeg's own report: the error's message starts with the whole command line. */
const lastWords = (e: unknown) =>
  String((e as { stderr?: string }).stderr ?? "").split("\n").filter((l) => l.trim()).slice(-2).join("\n");

/** The cover from a frame of a video (`at` seconds) or from a picture. */
export async function makePoster(src: string, dir: string, at?: number): Promise<Manifest> {
  checkSource(src, dir, ["poster.jpg", "poster.new.jpg"]);
  fs.mkdirSync(dir, { recursive: true });
  const poster = path.join(dir, "poster.jpg");
  // a new name first: the poster.jpg of an earlier run must not count as this run's frame
  const fresh = path.join(dir, "poster.new.jpg");
  fs.rmSync(fresh, { force: true });
  try {
    await ffmpeg(posterArgs(src, fresh, at));
    if (!fs.existsSync(fresh)) throw new Error("ffmpeg wrote no frame");
  } catch (cause) {
    const hint = at === undefined ? `cannot read the picture ${src}` : `no frame at ${at} s: is it past the end of the video?`;
    throw new Error([hint, lastWords(cause)].filter(Boolean).join("\n"), { cause });
  }
  fs.renameSync(fresh, poster);
  return writeManifest(dir, { poster });
}
