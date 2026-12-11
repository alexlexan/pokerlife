const IMAGE_LINE = /^!\[.*?\]\((.*?)\)$/;
const INLINE_IMAGES = /!\[.*?\]\(.*?\)\n?/g;

export type Segment = { type: "text"; content: string } | { type: "images"; urls: string[] };

/** Markdown without its inline images (compact cards). */
export const stripImages = (text: string): string => text.replace(INLINE_IMAGES, "").trim();

/**
 * Truncate markdown-safe: never leave a bold / italic marker open.
 * Strips inline images before truncating.
 */
export const safeTruncate = (text: string, limit: number): string => {
  const stripped = text.replace(INLINE_IMAGES, "");
  if (stripped.length <= limit) return stripped;
  let cut = stripped.lastIndexOf(" ", limit);
  if (cut < limit * 0.5) cut = limit;
  let result = stripped.slice(0, cut);

  const boldCount = (result.match(/\*\*/g) || []).length;
  if (boldCount % 2 !== 0) result += "**";
  const italicCount = (result.match(/(?<!\*)\*(?!\*)/g) || []).length;
  if (italicCount % 2 !== 0) result += "*";
  const underscoreCount = (result.match(/(?<!\w)_(?!\w)|(?<=\w)_(?!\w)/g) || []).length;
  if (underscoreCount % 2 !== 0) result += "_";

  return result + "…";
};

/**
 * Split markdown into alternating text and image-group segments.
 * Consecutive image lines (blank lines between them allowed) become one image group (carousel).
 */
export const splitSegments = (text: string): Segment[] => {
  const lines = text.split("\n");
  const segments: Segment[] = [];
  let textBuf: string[] = [];
  let imgBuf: string[] = [];

  const flushText = () => {
    const joined = textBuf.join("\n").trim();
    if (joined) segments.push({ type: "text", content: joined });
    textBuf = [];
  };
  const flushImages = () => {
    if (imgBuf.length > 0) segments.push({ type: "images", urls: imgBuf });
    imgBuf = [];
  };

  lines.forEach((line, i) => {
    const image = line.match(IMAGE_LINE);
    if (image) {
      flushText();
      imgBuf.push(image[1]);
      return;
    }
    if (line.trim() === "" && imgBuf.length > 0) {
      // a blank line between images keeps the group going
      const next = lines.slice(i + 1).find((l) => l.trim() !== "");
      if (next && IMAGE_LINE.test(next)) return;
    }
    flushImages();
    textBuf.push(line);
  });
  flushText();
  flushImages();

  return segments;
};
