// parser/src/x/tweet.ts — an X post as the API returns it → the text and media of a desk card.

export interface XUrlEntity {
  start: number;
  end: number;
  url: string;
  expanded_url?: string;
  display_url?: string;
  media_key?: string;
}

export interface XTweet {
  id: string;
  text: string;
  author_id?: string;
  created_at?: string;
  entities?: { urls?: XUrlEntity[] };
  /** Posts over 280 characters: the full text (`text` is cut). */
  note_tweet?: { text: string; entities?: { urls?: XUrlEntity[] } };
  attachments?: { media_keys?: string[] };
}

export interface XMedia {
  media_key: string;
  type: "photo" | "video" | "animated_gif" | string;
  url?: string;
  preview_image_url?: string;
  variants?: { bit_rate?: number; content_type: string; url: string }[];
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };

/** Links to the post's own photos/videos (pic.x.com…) — the media is attached separately, the link is noise. */
const isOwnMediaLink = (u: XUrlEntity) =>
  Boolean(u.media_key) || /^(pic\.(x|twitter)\.com)\//.test(u.display_url ?? "") || /\/(photo|video)\/\d+$/.test(u.expanded_url ?? "");

/**
 * The post's full text: long posts from note_tweet, t.co links expanded to the real address, links to the post's own
 * media dropped, HTML entities decoded.
 */
export function tweetText(t: XTweet): string {
  const src = t.note_tweet?.text ? t.note_tweet : t;
  let text = src.text;
  const urls = [...(src.entities?.urls ?? [])].sort((a, b) => b.start - a.start);
  for (const u of urls) {
    // offsets count code points, not UTF-16 units: replace by the t.co address itself, which is unique enough
    const replacement = isOwnMediaLink(u) ? "" : (u.expanded_url ?? u.url);
    text = text.split(u.url).join(replacement);
  }
  text = text.replace(/&(amp|lt|gt|quot|#39);/g, (m) => ENTITIES[m] ?? m);
  return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** Media files of the post: photos as is, videos and GIFs as their best MP4. */
/** A file of a post: `alt` — smaller MP4 variants of a video, best first, tried when `url` cannot be downloaded. */
export interface TweetFile { url: string; kind: "photo" | "video"; alt?: string[] }

export function tweetMedia(t: XTweet, media: XMedia[]): TweetFile[] {
  const byKey = new Map(media.map((m) => [m.media_key, m]));
  const out: TweetFile[] = [];
  for (const key of t.attachments?.media_keys ?? []) {
    const m = byKey.get(key);
    if (!m) continue;
    if (m.type === "photo" && m.url) {
      out.push({ url: m.url, kind: "photo" });
    } else if (m.type === "video" || m.type === "animated_gif") {
      const [best, ...rest] = (m.variants ?? [])
        .filter((v) => v.content_type === "video/mp4")
        .sort((a, b) => (b.bit_rate ?? 0) - (a.bit_rate ?? 0));
      if (best) out.push({ url: best.url, kind: "video", ...(rest.length ? { alt: rest.map((v) => v.url) } : {}) });
    }
  }
  return out;
}

/** Minimum length of a post without media, links and @mentions not counted. */
export const MIN_TEXT = 25;

/**
 * Posts not worth a card, dropped before Notion (they were already paid for — this only saves the moderator's time):
 * a bare link, a few words without media. Everything else goes to the moderator, who decides as for TG.
 */
export function skipReason(text: string, mediaCount: number): string | null {
  const words = text.replace(/https?:\/\/\S+/g, "").replace(/@\w+/g, "").replace(/\s+/g, " ").trim();
  if (!words && !mediaCount) return "empty";
  if (!mediaCount && words.length < MIN_TEXT) return "too short";
  return null;
}

/** Numeric comparison of post ids (snowflakes exceed Number). */
export const idGreater = (a: string, b: string) => BigInt(a) > BigInt(b);
