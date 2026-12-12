// api/src/lib/profile/avatar.ts — what an uploaded avatar may be. The browser already resized it to 512² WebP.
export const AVATAR_MAX_BYTES = 1024 * 1024;

export type AvatarKind = { ext: "webp" | "png" | "jpg"; type: "image/webp" | "image/png" | "image/jpeg" };

/** Detects the format by magic bytes (never trust Content-Type); null = not an accepted image. */
export function sniffImage(b: Buffer): AvatarKind | null {
  if (b.length >= 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return { ext: "webp", type: "image/webp" };
  if (b.length >= 8 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) return { ext: "png", type: "image/png" };
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  return null;
}
