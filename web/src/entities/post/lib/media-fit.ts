/** Below this width/height ratio media counts as portrait-ish: cropping it into a landscape card loses most of it. */
export const PORTRAIT_RATIO = 1.2;

/**
 * How a card shows media of natural ratio `media` (width / height) in a box of ratio `box`:
 * "cover" fills the box (landscape media, or still unknown), "contain" shows the whole media over a
 * blurred copy of itself (portrait-ish media, Instagram-style). Media no narrower than the box always covers,
 * so a square tile keeps cropping square and landscape media.
 */
export const mediaFit = (media: number | null | undefined, box: number): "cover" | "contain" => {
  if (!media || !Number.isFinite(media)) return "cover";
  return media < Math.min(PORTRAIT_RATIO, box) ? "contain" : "cover";
};


/** The tallest (4:5) and widest (1.91:1) frame a post's media gets on a single-column view (Instagram's bounds). */
export const FRAME_MIN_RATIO = 4 / 5;
export const FRAME_MAX_RATIO = 1.91;

/** The frame ratio (width / height) for media of natural ratio `media`: its own ratio, clamped to the bounds. */
export const frameRatio = (media: number | null | undefined, fallback: number): number => {
  if (!media || !Number.isFinite(media)) return fallback;
  return Math.min(FRAME_MAX_RATIO, Math.max(FRAME_MIN_RATIO, media));
};
