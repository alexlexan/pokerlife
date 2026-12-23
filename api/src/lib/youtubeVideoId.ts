const ID = /^[\w-]{11}$/;

/** YouTube video id from an id or a watch / youtu.be / shorts / live / embed link; null for anything else. */
export function youtubeVideoId(value: string): string | null {
  const v = value.trim();
  if (ID.test(v)) return v;
  let url: URL;
  try {
    url = new URL(v);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m)\./, "");
  const [first, second] = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (host === "youtu.be") id = first;
  else if (host === "youtube.com") id = first === "watch" ? url.searchParams.get("v") : /^(shorts|live|embed)$/.test(first ?? "") ? second : null;
  return id && ID.test(id) ? id : null;
}
