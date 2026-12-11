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

