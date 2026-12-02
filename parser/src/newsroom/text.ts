/** Split into chunks of at most `max` UTF-16 units without cutting a surrogate pair. */
export function chunkSafe(text: string, max = 2000): string[] {
  const out: string[] = [];
  let i = 0;
  while (i < text.length) {
    let end = Math.min(i + max, text.length);
    if (end < text.length) {
      const c = text.charCodeAt(end - 1);
      if (c >= 0xd800 && c < 0xdc00) end--; // high surrogate at the cut → keep the pair together in the next chunk
    }
    out.push(text.slice(i, end));
    i = end;
  }
  return out;
}

export const sliceSafe = (text: string, max = 2000) => chunkSafe(text, max)[0] ?? "";
