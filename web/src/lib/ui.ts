/** Page container: 1280px max, 16px / 56px side padding (Doop --spacing-gutter). */
export const PAGE = "mx-auto w-full max-w-[1280px] px-4 md:px-14";

/** Keyboard focus ring for buttons, chips, tabs and link cards (mouse clicks don't show it). */
export const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ground";
/** The same ring drawn inside the element, for controls in a scrolling row that would clip an outer ring. */
export const FOCUS_RING_INSET = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/60";

/** next/image `sizes` for post media (post page column, modal media column, markdown images): ≤720px, full width on phones. */
export const POST_MEDIA_SIZES = "(max-width: 768px) 100vw, 720px";
