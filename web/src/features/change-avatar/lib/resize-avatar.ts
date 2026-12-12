// web/src/features/change-avatar/lib/resize-avatar.ts
import { squareCrop } from "./square-crop";

export const AVATAR_SIDE = 512;

/** Center-crops to a square and encodes a 512×512 WebP (≈30–80 KB), so the API stores a small file. */
export const resizeAvatar = async (file: File): Promise<Blob> => {
  const bitmap = await createImageBitmap(file);
  const { sx, sy, size } = squareCrop(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIDE;
  canvas.height = AVATAR_SIDE;
  canvas.getContext("2d")!.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIDE, AVATAR_SIDE);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode failed"))), "image/webp", 0.85),
  );
};
