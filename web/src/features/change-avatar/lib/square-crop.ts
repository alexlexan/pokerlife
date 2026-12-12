// web/src/features/change-avatar/lib/square-crop.ts
/** The largest centered square of a w×h image. */
export const squareCrop = (w: number, h: number) => {
  const size = Math.min(w, h);
  return { sx: Math.round((w - size) / 2), sy: Math.round((h - size) / 2), size };
};
