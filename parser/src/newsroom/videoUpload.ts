// parser/src/newsroom/videoUpload.ts — the files of a teaching video in our bucket: assets/learn/<slug>/<lang>/<hash>-….
// The hash is the content's: the CDN keeps a file for 30 days, so a new version must get a new address.
import { createHash } from "crypto";
import fs from "fs";
import { readManifest } from "./videoEncode";

const PREFIX = "assets/learn/";
type UploadDeps = {
  size: (key: string) => Promise<number | null>;
  put: (file: string, key: string, contentType: string) => Promise<void>;
  publicUrl: string | undefined;
};
export type UploadedVideo = {
  durationSec?: number; width?: number; height?: number; url1080?: string | null; url720?: string | null; posterUrl?: string;
};

const baseOf = (publicUrl: string | undefined): string => {
  if (!publicUrl) throw new Error("S3_PUBLIC_URL is not set");
  return publicUrl.replace(/\/+$/, "");
};

async function fileHash(file: string): Promise<string> {
  const h = createHash("sha256");
  for await (const chunk of fs.createReadStream(file)) h.update(chunk as Buffer);
  return h.digest("hex").slice(0, 12);
}

/** Uploads what `videos encode` / `videos poster` left in `dir`; returns the fields for `videos add|update --json`. */
export async function uploadVideoDir(dir: string, slug: string, lang: string, deps: UploadDeps): Promise<UploadedVideo> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`slug must be lowercase latin words joined by - (got ${slug})`);
  if (lang !== "ru" && lang !== "en") throw new Error(`language: ru | en (got ${lang})`);
  const base = baseOf(deps.publicUrl);
  const m = readManifest(dir);
  // the kept poster alone would pass for "only a new cover" and the missing video would go unnoticed
  if (m.encoding) throw new Error(`the encode in ${dir} is still running or was interrupted: wait for it; run it again only if it is no longer running`);
  if (!m.files && !m.poster) throw new Error(`no manifest.json with files in ${dir}: run videos encode first`);
  const send = async (file: string, suffix: string, type: string) => {
    const before = fs.statSync(file);
    const key = `${PREFIX}${slug}/${lang}/${await fileHash(file)}-${suffix}`;
    // an interrupted upload is simply repeated: finished files are found here
    if ((await deps.size(key)) !== before.size) await deps.put(file, key, type);
    // the key promises the content that was hashed
    const after = fs.statSync(file);
    if (after.ino !== before.ino || after.size !== before.size || after.mtimeMs !== before.mtimeMs) {
      throw new Error(`${file} changed during the upload: run the upload again`);
    }
    return `${base}/${key}`;
  };
  const out: UploadedVideo = {};
  if (m.files) {
    Object.assign(out, { durationSec: m.durationSec, width: m.width, height: m.height });
    out.url1080 = m.files["1080"] ? await send(m.files["1080"], "1080.mp4", "video/mp4") : null;
    out.url720 = m.files["720"] ? await send(m.files["720"], "720.mp4", "video/mp4") : null;
  }
  if (m.poster) out.posterUrl = await send(m.poster, "poster.jpg", "image/jpeg");
  return out;
}

// what uploadVideoDir writes; a query, #, % or // would make S3 delete nothing and still answer "done"
const VIDEO_KEY = /^assets\/learn\/[a-z0-9-]+\/(ru|en)\/[\w.-]+$/;

/** The object key of a teaching-video file, or null: nothing else may be deleted from here. */
export function videoKeyOf(url: string, publicUrl: string | undefined): string | null {
  const base = baseOf(publicUrl);
  if (!url.startsWith(`${base}/`) || url.includes("..")) return null;
  const key = url.slice(base.length + 1);
  return VIDEO_KEY.test(key) ? key : null;
}

/** Deletes files the API no longer refers to. The row is already changed, so a failure is reported, not thrown. */
export async function deleteVideoFiles(urls: string[], deps: { del: (key: string) => Promise<void>; publicUrl: string | undefined }) {
  const deleted: string[] = [];
  const failed: string[] = [];
  for (const url of urls) {
    try {
      const key = videoKeyOf(url, deps.publicUrl);
      if (!key) throw new Error("not ours");
      await deps.del(key);
      deleted.push(url);
    } catch {
      failed.push(url);
    }
  }
  return { deleted, failed };
}
