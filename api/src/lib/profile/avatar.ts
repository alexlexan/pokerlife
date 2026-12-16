// api/src/lib/profile/avatar.ts — what an uploaded avatar may be, and what we store: every upload is decoded and
// re-encoded here (the browser's 512² resize is a convenience, a direct PUT skips it), so the CDN only ever holds a
// 512² WebP without metadata (no EXIF/GPS), and a decompression bomb is refused before it is decoded.
import sharp from "sharp";

export const AVATAR_MAX_BYTES = 1024 * 1024;
/** Decoded size cap (width × height): a 1 MB PNG can claim 16k × 16k. */
export const AVATAR_MAX_PIXELS = 4096 * 4096;
export const AVATAR_SIZE = 512;

export type AvatarKind = { ext: "webp" | "png" | "jpg"; type: "image/webp" | "image/png" | "image/jpeg" };

/** Detects the format by magic bytes (never trust Content-Type); null = not an accepted image. */
export function sniffImage(b: Buffer): AvatarKind | null {
  if (b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (b.length >= 8 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) return { ext: "png", type: "image/png" };
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  return null;
}

const isPixelLimit = (e: unknown) => e instanceof Error && /pixel limit/i.test(e.message);

export class AvatarError extends Error {
  constructor(readonly code: "bad_image" | "image_too_large") {
    super(code);
  }
}

/**
 * The stored avatar: EXIF orientation applied, center-cropped to a square, 512², WebP, metadata stripped (sharp keeps
 * none unless asked). Only the first frame of an animated image. Throws AvatarError.
 */
export async function normalizeAvatar(input: Buffer): Promise<{ body: Buffer; ext: "webp"; type: "image/webp" }> {
  if (!sniffImage(input)) throw new AvatarError("bad_image");
  const opts = { limitInputPixels: AVATAR_MAX_PIXELS, failOn: "error" as const };
  let meta: sharp.Metadata;
  try {
    meta = await sharp(input, opts).metadata(); // the header only: nothing decoded yet
  } catch (e) {
    throw new AvatarError(isPixelLimit(e) ? "image_too_large" : "bad_image");
  }
  if (!meta.width || !meta.height) throw new AvatarError("bad_image");
  if (meta.width * meta.height > AVATAR_MAX_PIXELS) throw new AvatarError("image_too_large");
  try {
    const body = await sharp(input, opts)
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover", position: "centre" })
      .webp({ quality: 82 })
      .toBuffer();
    return { body, ext: "webp", type: "image/webp" };
  } catch (e) {
    throw new AvatarError(isPixelLimit(e) ? "image_too_large" : "bad_image");
  }
}
