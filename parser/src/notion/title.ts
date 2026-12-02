// parser/src/notion/title.ts
import { sliceSafe } from "../newsroom/text";

/**
 * Card title from a TG message: plain text without Markdown (images, links, headings, emphasis, code),
 * whitespace collapsed, at most `max` characters. Rich (Instant View) posts arrive as Markdown.
 */
export function plainTitle(text: string, max = 80): string {
  const plain = text
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")            // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")          // links → their text
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")               // headings
    .replace(/^\s{0,3}>\s?/gm, "")                    // quotes
    .replace(/(\*\*|__|~~|`)/g, "")                   // bold, strike, code
    .replace(/(^|[\s(])[*_](?=\S)|(?<=\S)[*_](?=[\s).,!?:;]|$)/g, "$1") // italic markers
    .replace(/\s+/g, " ")
    .trim();
  return sliceSafe(plain, max);
}
