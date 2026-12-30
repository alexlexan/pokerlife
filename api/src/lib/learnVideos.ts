// api/src/lib/learnVideos.ts — teaching videos: what the routes select, how a body is checked, related videos.
import { oneOf, parseFields, type Kind } from "./fields";

export const LEARN_VIDEO_LANGS = ["ru", "en"] as const;
export type LearnVideoLang = (typeof LEARN_VIDEO_LANGS)[number];
export const isLearnVideoLang = (v: unknown): v is LearnVideoLang => LEARN_VIDEO_LANGS.includes(v as LearnVideoLang);

export type Chapter = { t: number; title: string };

/** What the site may show. */
export const VISIBLE = { hidden: false, publishedAt: { not: null } } as const;

export const CARD_SELECT = {
  slug: true, kind: true, title: true, posterUrl: true, durationSec: true, publishedAt: true,
} as const;

export const DETAIL_SELECT = {
  ...CARD_SELECT, lang: true, description: true, url1080: true, url720: true, width: true, height: true, chapters: true,
  links: true, authorName: true, authorLinks: true, updatedAt: true,
  festival: { select: { slug: true, nameEn: true, nameRu: true } },
  players: { select: { slug: true, nameEn: true, nameRu: true }, orderBy: { nameEn: "asc" } },
} as const;

const REQUIRED = ["slug", "lang", "kind", "title", "description", "posterUrl", "durationSec", "width", "height"] as const;
const FIELDS: Record<string, Kind> = {
  slug: "string", lang: oneOf(LEARN_VIDEO_LANGS), kind: oneOf(["TOURNAMENT", "DEEP_RUN", "HAND", "THEORY"] as const),
  title: "string", description: "string", url1080: "mediaUrl", url720: "mediaUrl", posterUrl: "mediaUrl",
  durationSec: "int", width: "int", height: "int", links: "strings", authorName: "string", authorLinks: "strings", recordedAt: "date", hidden: "bool",
};
/** Every key a body may carry: a typo (`hiden`) must not look like success. */
const ALLOWED = [...Object.keys(FIELDS), "chapters", "festivalSlug", "playerSlugs"];
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LINK = /^\/learn(\/[a-z0-9-]+)*$/;

/** An outside page of the author; no credentials in the address, so it cannot look like another site. */
function isAuthorLink(value: string): boolean {
  const u = URL.canParse(value) ? new URL(value) : null;
  return u?.protocol === "https:" && !u.username && !u.password;
}

function parseChapters(value: unknown): Chapter[] | null {
  if (value === null) return [];
  if (!Array.isArray(value)) return null;
  const out: Chapter[] = [];
  for (const c of value as { t?: unknown; title?: unknown }[]) {
    const title = typeof c?.title === "string" ? c.title.trim() : "";
    if (!title || !Number.isInteger(c.t) || (c.t as number) < 0) return null;
    if (out.length && (c.t as number) <= out[out.length - 1].t) return null;
    out.push({ t: c.t as number, title });
  }
  return out;
}

/** Column values of a body (festivalSlug / playerSlugs are resolved by the route). */
export function parseLearnVideo(
  body: Record<string, unknown>,
  mode: "create" | "update",
): { data: Record<string, unknown> } | { error: string } {
  const extra = Object.keys(body).filter((k) => !ALLOWED.includes(k));
  if (extra.length) return { error: `unknown keys ${extra.map((k) => `"${k}"`).join(", ")}; allowed keys: ${ALLOWED.join(", ")}` };
  if (mode === "update" && (body.slug !== undefined || body.lang !== undefined)) return { error: "slug and lang cannot be changed" };
  const f = parseFields(body, FIELDS, [...REQUIRED, "hidden", "recordedAt"]);
  if ("error" in f) return f;
  const { data } = f;
  if (mode === "create") {
    const missing = REQUIRED.find((k) => data[k] === undefined);
    if (missing) return { error: `${missing} is required` };
    delete data.hidden; // a new video always starts hidden
  }
  if (typeof data.slug === "string" && !SLUG.test(data.slug)) return { error: "slug must be lowercase latin words joined by -" };
  if (data.slug === "sitemap") return { error: "slug «sitemap» is reserved" };
  for (const k of ["title", "description"]) {
    if (typeof data[k] !== "string") continue;
    data[k] = (data[k] as string).trim();
    if (!data[k]) return { error: `${k} is empty` };
  }
  for (const k of ["durationSec", "width", "height"]) if (data[k] === 0) return { error: `${k} must be positive` };
  const badLink = (data.links as string[] | undefined)?.find((l) => !LINK.test(l));
  if (badLink !== undefined) return { error: `links must be site paths like /learn/strategy/positions, got ${JSON.stringify(badLink)}` };
  if (typeof data.authorName === "string") data.authorName = data.authorName.trim() || null;
  const badAuthorLink = (data.authorLinks as string[] | undefined)?.find((l) => !isAuthorLink(l));
  if (badAuthorLink !== undefined) return { error: `authorLinks must be https URLs, got ${JSON.stringify(badAuthorLink)}` };
  if (body.chapters !== undefined) {
    const chapters = parseChapters(body.chapters);
    if (!chapters) return { error: "chapters must be [{t: whole seconds, ascending, title}]" };
    data.chapters = chapters;
  }
  return { data };
}

/** Checks that need the whole row (after an update: the old row with the changes on top). */
export function videoStateError(v: {
  url1080?: unknown; url720?: unknown; durationSec: number; chapters?: Chapter[]; authorName?: string | null; authorLinks?: string[];
}): string | null {
  if (!v.url1080 && !v.url720) return "url1080 or url720 is required";
  const last = v.chapters?.at(-1);
  if (last && last.t >= v.durationSec) return `chapters must start before the end (${v.durationSec} s), got ${last.t}`;
  if (v.authorLinks?.length && !v.authorName) return "authorLinks need authorName";
  return null;
}

/** Up to `n` of `rows` (newest first): the same kind, then the rest. */
export function pickRelated<T extends { kind: string }>(rows: T[], kind: string, n = 4): T[] {
  return [...rows.filter((r) => r.kind === kind), ...rows.filter((r) => r.kind !== kind)].slice(0, n);
}
