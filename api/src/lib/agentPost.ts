// api/src/lib/agentPost.ts
import { parseFields, oneOf } from "./fields";
import { mediaUrlError } from "./mediaHosts";

export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;
export const ORIGINS = ["TG", "WEB", "DATA"] as const;

const POST_FIELDS = {
  notionPageId: "string",
  origin: oneOf(ORIGINS),
  title: "string",
  titleEn: "string",
  text: "string",
  textEn: "string",
  category: oneOf(CATEGORIES),
  mediaUrls: "strings",
  sourceUrls: "strings",
  imageCredit: "string",
  published: "bool",
  untitled: "bool",
} as const;

const REF_FIELDS = {
  playerSlugs: "strings",
  mainPlayerSlug: "string",
  mediaSourceSlug: "string",
  festivalSlug: "string",
  eventSlug: "string",
} as const;

export interface PostRefs {
  playerSlugs?: string[];
  mainPlayerSlug?: string | null;
  mediaSourceSlug?: string | null;
  festivalSlug?: string | null;
  eventSlug?: string | null;
}

export interface ParsedPost {
  data: Record<string, unknown>;
  refs: PostRefs;
  date: Date | null;
  tg: { tgChannelId: string; tgMessageId: string } | null;
}

export function parsePostBody(body: Record<string, unknown>, mode: "create" | "update"): ParsedPost | { error: string } {
  const fields = parseFields(body, POST_FIELDS, ["notionPageId", "origin", "category", "published", "untitled"]);
  if ("error" in fields) return fields;
  const refs = parseFields(body, REF_FIELDS);
  if ("error" in refs) return refs;
  const extra = parseFields(body, { date: "date", tgChannelId: "string", tgMessageId: "string" });
  if ("error" in extra) return extra;

  if (mode === "update") {
    if (body.origin !== undefined) return { error: "origin cannot be changed" };
    if (body.title === null) return { error: "title cannot be cleared" };
    if (body.untitled !== undefined) return { error: "untitled is set on publish or via PATCH /agent/posts/:slug/edit (title: null)" };
  }
  if ((body.tgChannelId != null) !== (body.tgMessageId != null)) {
    return { error: "tgChannelId and tgMessageId go together" };
  }

  const data = fields.data;
  // images/videos are shown from our CDN only (uploaded via `NR media upload`), like every other media field
  for (const url of (data.mediaUrls as string[] | undefined) ?? []) {
    const err = mediaUrlError("mediaUrls", url);
    if (err) return { error: `${err} (got ${JSON.stringify(url)})` };
  }
  const bad = ((data.sourceUrls as string[] | undefined) ?? []).find((u) => !/^https?:\/\/\S+$/.test(u));
  if (bad !== undefined) return { error: `sourceUrls must contain only http(s) URLs, got ${JSON.stringify(bad)}` };
  if (mode === "create") {
    if (!data.notionPageId) return { error: "notionPageId is required" };
    const origin = (data.origin as string | undefined) ?? "TG";
    if (origin !== "TG" && !data.title) return { error: "title is required for WEB and DATA posts" };
    if (data.untitled === true) {
      if (origin !== "TG") return { error: "only TG posts can be untitled" };
      if (data.title || data.titleEn) return { error: "an untitled post cannot have title/titleEn" };
      // a republish of a post that had a headline drops it
      data.title = null;
      data.titleEn = null;
    } else if (origin === "TG" && typeof data.title === "string") {
      if (!data.title.trim()) return { error: "title cannot be empty (send untitled: true for no headline)" };
      data.untitled = false;
    }
  }

  const { tgChannelId, tgMessageId, date } = extra.data as { tgChannelId?: string; tgMessageId?: string; date?: Date | null };
  return {
    data,
    refs: refs.data as PostRefs,
    date: date ?? null,
    tg: tgChannelId && tgMessageId ? { tgChannelId, tgMessageId } : null,
  };
}

/** Visibility after POST /agent/posts: a republish never re-shows a post the owner hid. */
export function publishedOnUpsert(passed: boolean | undefined, existing: { published: boolean } | null): boolean {
  if (passed !== undefined) return passed;
  return existing ? existing.published : true;
}

const EDIT_TEXT = ["title", "titleEn", "text", "textEn", "imageCredit"] as const;
const EDIT_REFS = ["mainPlayerSlug", "playerSlugs"] as const;
/**
 * Re-illustrating a published post (photo-editor post mode, `/post photo <slug>`). TG posts: only a post without the
 * channel's own media (a cover we add — it always has an imageCredit; channel media never does), see checkEditForPost.
 */
const EDIT_MEDIA = ["mediaUrls"] as const;

/**
 * Body of PATCH /agent/posts/:slug/edit — what an agent may change in a published post.
 * TG posts: `title: null` means «no headline» (untitled, titleEn cleared too); a title string gives the post a headline.
 * Whether the post may do that depends on its origin — `checkEditForPost`.
 */
export function parsePostEdit(body: Record<string, unknown>): { data: Record<string, string | string[] | boolean | null>; refs: PostRefs } | { error: string } {
  const data: Record<string, string | null> = {};
  const refs: PostRefs = {};
  let mediaUrls: string[] | undefined;
  for (const [k, v] of Object.entries(body)) {
    if (k === "mediaUrls") {
      if (!Array.isArray(v) || !v.length || v.some((s) => typeof s !== "string")) return { error: "mediaUrls must be a non-empty array of image URLs" };
      for (const url of v as string[]) {
        const err = mediaUrlError("mediaUrls", url);
        if (err) return { error: `${err} (got ${JSON.stringify(url)})` };
      }
      mediaUrls = v as string[];
    } else if ((EDIT_TEXT as readonly string[]).includes(k)) {
      if (v !== null && typeof v !== "string") return { error: `${k} must be a string or null` };
      data[k] = v as string | null;
    } else if (k === "mainPlayerSlug") {
      if (v !== null && typeof v !== "string") return { error: "mainPlayerSlug must be a string or null" };
      refs.mainPlayerSlug = v as string | null;
    } else if (k === "playerSlugs") {
      if (!Array.isArray(v) || v.some((s) => typeof s !== "string")) return { error: "playerSlugs must be an array of slugs" };
      refs.playerSlugs = v as string[];
    } else {
      return { error: `${k} cannot be edited here (allowed: ${[...EDIT_TEXT, ...EDIT_REFS, ...EDIT_MEDIA].join(", ")})` };
    }
  }
  if (!Object.keys(data).length && !Object.keys(refs).length && !mediaUrls) return { error: "nothing to edit" };
  if (mediaUrls && !(typeof data.imageCredit === "string" && data.imageCredit.trim())) {
    return { error: "mediaUrls needs a non-empty imageCredit in the same edit (where the new image is from)" };
  }
  if ("text" in data && !data.text?.trim()) return { error: "text cannot be empty" };
  if ("title" in data && data.title !== null && !data.title.trim()) return { error: "title cannot be empty (null = no headline, TG posts only)" };
  if (data.title === null) {
    if (typeof data.titleEn === "string") return { error: "titleEn needs a title: an untitled post has neither" };
    data.titleEn = null;
  }
  const out: Record<string, string | string[] | boolean | null> = { ...data };
  if ("title" in data) out.untitled = data.title === null;
  if (mediaUrls) out.mediaUrls = mediaUrls;
  return { data: out, refs };
}

/**
 * A TG post whose media came from the channel: photos/videos with no imageCredit (only an image we added has a credit).
 * Unknown fields (not selected) count as channel media — the safe side.
 */
export function hasChannelMedia(post: { mediaUrls?: string[]; imageCredit?: string | null }): boolean {
  if (post.mediaUrls === undefined) return true;
  return post.mediaUrls.length > 0 && !post.imageCredit?.trim();
}

/**
 * An edit (parsePostEdit) the post itself rules out: only TG posts may go without a headline; a TG post's own channel
 * media is never replaced (a TG post without media, or with an image we added earlier, may get one).
 */
export function checkEditForPost(
  data: Record<string, unknown>,
  post: { origin: string; title: string | null; mediaUrls?: string[]; imageCredit?: string | null },
): string | null {
  if (data.untitled === true && post.origin !== "TG") return "title cannot be cleared: WEB and DATA posts need a headline";
  if (post.origin === "TG" && hasChannelMedia(post)) {
    if (data.mediaUrls !== undefined) return "mediaUrls of this TG post are the channel's own media: they are never replaced (only a TG post without media, or with an image we added, can get one)";
    if (data.imageCredit !== undefined) return "imageCredit: this TG post shows the channel's own media, which has no credit";
  }
  if (typeof data.titleEn === "string" && !("title" in data) && !post.title) {
    return "titleEn needs a title: set title (RU) in the same edit";
  }
  return null;
}

/** Published posts that still need an English version (for /post backfill-en). */
export function missingEnWhere() {
  return { published: true, text: { not: null }, OR: [{ textEn: null }, { textEn: "" }] };
}
