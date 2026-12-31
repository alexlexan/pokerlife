// api/src/lib/agentPost.ts
import { parseFields, oneOf } from "./fields";
import { isVideoUrl, mediaUrlError } from "./mediaHosts";

export const CATEGORIES = ["EVENTS", "EDUCATION", "HIGHLIGHTS", "OFFLINE", "LIFE", "ANALYSIS"] as const;
export const ORIGINS = ["TG", "WEB", "DATA"] as const;

const POST_FIELDS = {
  notionPageId: "string",
  origin: oneOf(ORIGINS),
  title: "string",
  titleEn: "string",
  text: "string",
  textEn: "string",
  brief: "string",
  briefEn: "string",
  priority: "int",
  category: oneOf(CATEGORIES),
  mediaUrls: "strings",
  sourceUrls: "strings",
  imageCredit: "string",
  posterUrl: "string",
  mediaHiddenEn: "strings",
  hideEn: "bool",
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
  /** posts edit: players added to the post's current list (no read-modify-write in the client, no lost update) */
  addPlayerSlugs?: string[];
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

/** The paragraph for the Telegram digest (newsroom/guides/tone.md «Абзац для сводки»). */
export const BRIEF_MAX = 300;
function briefError(data: Record<string, unknown>): string | null {
  for (const k of ["brief", "briefEn"]) {
    const v = data[k];
    if (typeof v === "string" && v.length > BRIEF_MAX) return `${k} must be at most ${BRIEF_MAX} characters (got ${v.length})`;
  }
  return null;
}

export function parsePostBody(body: Record<string, unknown>, mode: "create" | "update"): ParsedPost | { error: string } {
  const fields = parseFields(body, POST_FIELDS, ["notionPageId", "origin", "category", "published", "untitled", "hideEn"]);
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
  const briefErr = briefError(data);
  if (briefErr) return { error: briefErr };
  if (typeof data.priority === "number" && (data.priority < 1 || data.priority > 5)) return { error: "priority must be from 1 (most important) to 5" };
  // images/videos are shown from our CDN only (uploaded via `NR media upload`), like every other media field
  for (const url of (data.mediaUrls as string[] | undefined) ?? []) {
    const err = mediaUrlError("mediaUrls", url);
    if (err) return { error: `${err} (got ${JSON.stringify(url)})` };
  }
  if (typeof data.posterUrl === "string") {
    const err = mediaUrlError("posterUrl", data.posterUrl);
    if (err) return { error: `${err} (got ${JSON.stringify(data.posterUrl)})` };
  }
  if (data.posterUrl && data.origin !== undefined && data.origin !== "TG") return { error: "posterUrl is only for TG posts with video-only media" };
  const hiddenErr = hiddenEnError(data.mediaHiddenEn as string[] | undefined, data.mediaUrls as string[] | undefined);
  if (hiddenErr) return { error: hiddenErr };
  if (data.hideEn === true && !hideEnAllowed((data.mediaHiddenEn as string[] | undefined) ?? [], (data.mediaUrls as string[] | undefined) ?? [])) {
    return { error: "hideEn needs every image of the post hidden: mediaUrls and mediaHiddenEn in the same body, each image listed" };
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

/**
 * mediaHiddenEn — images of the post with Russian text, hidden on /en — must be some of the post's own mediaUrls:
 * checked against the mediaUrls of the same body (or the post's, for an edit: `checkEditForPost`).
 */
export function hiddenEnError(hidden: string[] | undefined, mediaUrls: string[] | undefined): string | null {
  if (!hidden?.length) return null;
  if (mediaUrls === undefined) return "mediaHiddenEn needs mediaUrls in the same body (it lists some of them)";
  const own = new Set(mediaUrls);
  const stray = hidden.find((u) => !own.has(u));
  return stray === undefined ? null : `mediaHiddenEn must list only the post's own mediaUrls, got ${JSON.stringify(stray)}`;
}

/**
 * hideEn (the post is left out of English lists) only when every image of the post is hidden on /en: a post whose
 * images still show there is never dropped from the English feeds. Videos do not count (they carry no text we check).
 */
export function hideEnAllowed(hidden: string[], mediaUrls: string[]): boolean {
  const images = mediaUrls.filter((u) => !isVideoUrl(u));
  const set = new Set(hidden);
  return images.length > 0 && images.every((u) => set.has(u));
}

/** Visibility after POST /agent/posts: a republish never re-shows a post the owner hid. */
export function publishedOnUpsert(passed: boolean | undefined, existing: { published: boolean } | null): boolean {
  if (passed !== undefined) return passed;
  return existing ? existing.published : true;
}

const EDIT_TEXT = ["title", "titleEn", "text", "textEn", "brief", "briefEn", "imageCredit"] as const;
const EDIT_REFS = ["mainPlayerSlug", "playerSlugs", "addPlayerSlugs"] as const;
/**
 * Re-illustrating a published post (photo-editor post mode, `/post photo <slug>`). TG posts: only a post without the
 * channel's own media (a cover we add — it always has an imageCredit; channel media never does), see checkEditForPost.
 */
const EDIT_MEDIA = ["mediaUrls", "posterUrl"] as const;
/** The English version (newsroom/guides/photos.md «Картинки на английской версии»): images hidden on /en, post left out of English lists. */
const EDIT_EN = ["mediaHiddenEn", "hideEn"] as const;

/**
 * Body of PATCH /agent/posts/:slug/edit — what an agent may change in a published post.
 * TG posts: `title: null` means «no headline» (untitled, titleEn cleared too); a title string gives the post a headline.
 * Whether the post may do that depends on its origin — `checkEditForPost`.
 */
export function parsePostEdit(body: Record<string, unknown>): { data: Record<string, string | string[] | boolean | null>; refs: PostRefs } | { error: string } {
  const data: Record<string, string | null> = {};
  const refs: PostRefs = {};
  let mediaUrls: string[] | undefined;
  let posterUrl: string | undefined;
  let mediaHiddenEn: string[] | undefined;
  let hideEn: boolean | undefined;
  for (const [k, v] of Object.entries(body)) {
    if (k === "mediaHiddenEn") {
      if (!Array.isArray(v) || v.some((s) => typeof s !== "string" || !s.trim())) return { error: "mediaHiddenEn must be an array of the post's image URLs ([] = none hidden)" };
      mediaHiddenEn = [...new Set(v as string[])];
      continue;
    }
    if (k === "hideEn") {
      if (typeof v !== "boolean") return { error: "hideEn must be true or false" };
      hideEn = v;
      continue;
    }
    if (k === "posterUrl") {
      if (typeof v !== "string" || !v.trim()) return { error: "posterUrl must be an image URL (a cover for a video-only TG post)" };
      const err = mediaUrlError("posterUrl", v);
      if (err) return { error: `${err} (got ${JSON.stringify(v)})` };
      posterUrl = v;
      continue;
    }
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
    } else if (k === "addPlayerSlugs") {
      if (!Array.isArray(v) || !v.length || v.some((s) => typeof s !== "string" || !s.trim())) return { error: "addPlayerSlugs must be a non-empty array of slugs" };
      refs.addPlayerSlugs = [...new Set((v as string[]).map((s) => s.trim()))];
    } else {
      return { error: `${k} cannot be edited here (allowed: ${[...EDIT_TEXT, ...EDIT_REFS, ...EDIT_MEDIA, ...EDIT_EN].join(", ")})` };
    }
  }
  if (!Object.keys(data).length && !Object.keys(refs).length && !mediaUrls && !posterUrl && !mediaHiddenEn && hideEn === undefined) return { error: "nothing to edit" };
  const briefErr = briefError(data);
  if (briefErr) return { error: briefErr };
  if (refs.playerSlugs && refs.addPlayerSlugs) return { error: "playerSlugs (the whole list) and addPlayerSlugs (additions) cannot go together" };
  if ((mediaUrls || posterUrl) && !(typeof data.imageCredit === "string" && data.imageCredit.trim())) {
    return { error: `${mediaUrls ? "mediaUrls" : "posterUrl"} needs a non-empty imageCredit in the same edit (where the new image is from)` };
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
  if (posterUrl) out.posterUrl = posterUrl;
  // a new image (our CDN, picked by the photo editor) has no text: the old list would point at images that are gone
  if (mediaHiddenEn) out.mediaHiddenEn = mediaHiddenEn;
  else if (mediaUrls) out.mediaHiddenEn = [];
  if (hideEn !== undefined) out.hideEn = hideEn;
  // a new image hides nothing, so the post is back in the English lists (unless this edit decides otherwise)
  else if (mediaUrls) out.hideEn = false;
  return { data: out, refs };
}

type MediaState = { mediaUrls?: string[]; imageCredit?: string | null; posterUrl?: string | null; mediaHiddenEn?: string[]; hideEn?: boolean };

/**
 * A TG post whose mediaUrls came from the channel. Only an image we added as the post's media has a credit and no
 * poster; a video post with our cover (posterUrl) has a credit too, but its mediaUrls are still the channel's videos.
 * Unknown fields (not selected) count as channel media — the safe side.
 */
export function hasChannelMedia(post: MediaState): boolean {
  if (post.mediaUrls === undefined) return true;
  return post.mediaUrls.length > 0 && (!post.imageCredit?.trim() || !!post.posterUrl);
}

/** A TG post whose channel media is video only: it may get a cover (posterUrl). */
export function isVideoOnly(post: MediaState): boolean {
  return !!post.mediaUrls?.length && post.mediaUrls.every(isVideoUrl);
}

/**
 * hideEn after an edit that did not set it: a post whose hidden list no longer covers its images (fewer hidden) goes
 * back into the English lists. undefined = leave as is.
 */
export function hideEnAfterEdit(data: Record<string, unknown>, post: MediaState): false | undefined {
  if (data.hideEn !== undefined || !post.hideEn || post.mediaUrls === undefined) return undefined;
  const hidden = (data.mediaHiddenEn as string[] | undefined) ?? post.mediaHiddenEn ?? [];
  return hideEnAllowed(hidden, (data.mediaUrls as string[] | undefined) ?? post.mediaUrls) ? undefined : false;
}

/**
 * An edit (parsePostEdit) the post itself rules out: only TG posts may go without a headline; a TG post's own channel
 * media is never replaced (a TG post without media, or with an image we added earlier, may get one).
 */
export function checkEditForPost(
  data: Record<string, unknown>,
  post: { origin: string; title: string | null } & MediaState,
): string | null {
  if (data.untitled === true && post.origin !== "TG") return "title cannot be cleared: WEB and DATA posts need a headline";
  if (data.posterUrl !== undefined && !(post.origin === "TG" && isVideoOnly(post))) {
    return "posterUrl is only for a TG post whose channel media is video only (other posts: mediaUrls)";
  }
  if (post.origin === "TG" && hasChannelMedia(post)) {
    if (data.mediaUrls !== undefined) return "mediaUrls of this TG post are the channel's own media: they are never replaced (a TG post without media, or with an image we added, can get one; a video-only post gets posterUrl)";
    const poster = data.posterUrl !== undefined || !!post.posterUrl;
    if (data.imageCredit !== undefined && !poster) return "imageCredit: this TG post shows the channel's own media, which has no credit";
  }
  if (Array.isArray(data.mediaHiddenEn) && post.mediaUrls !== undefined) {
    const err = hiddenEnError(data.mediaHiddenEn as string[], (data.mediaUrls as string[] | undefined) ?? post.mediaUrls);
    if (err) return err;
  }
  if (data.hideEn === true && post.mediaUrls !== undefined) {
    const hidden = (data.mediaHiddenEn as string[] | undefined) ?? post.mediaHiddenEn ?? [];
    if (!hideEnAllowed(hidden, (data.mediaUrls as string[] | undefined) ?? post.mediaUrls)) {
      return "hideEn needs every image of the post hidden (mediaHiddenEn lists each of them)";
    }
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
