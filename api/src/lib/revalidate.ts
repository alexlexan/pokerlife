// api/src/lib/revalidate.ts — on-demand revalidation of the web's cached pages after a write.
import type { Prisma } from "../generated/prisma/client";

/**
 * Cache tags of the web's server fetches (web/src/lib/cache-tags.ts — keep the names in sync):
 * lists `posts`, `players`, `festivals`, `stories`, `streams`, `learn-videos`; `home` = everything the home page fetches;
 * details `post:<slug>`, `player:<slug>`, `festival:<slug>`, `learn-video:<slug>` (raw slugs).
 */
export const TAG = {
  home: "home",
  posts: "posts",
  players: "players",
  festivals: "festivals",
  stories: "stories",
  streams: "streams",
  learnVideos: "learn-videos",
  post: (slug: string) => `post:${slug}`,
  player: (slug: string) => `player:${slug}`,
  festival: (slug: string) => `festival:${slug}`,
  learnVideo: (slug: string) => `learn-video:${slug}`,
} as const;

export const REVALIDATE_TIMEOUT_MS = 3000;

/**
 * Tell the web (POST `${WEB_INTERNAL_URL}/api/revalidate`) to expire these cache tags, so readers see the change on
 * their next load instead of after the fetch's TTL. Fire-and-forget: callers don't await it, it never throws
 * (failures are logged), gives up after REVALIDATE_TIMEOUT_MS, and is a no-op when WEB_INTERNAL_URL or
 * REVALIDATE_SECRET is unset (tests, local dev without the web). Pages then just refresh on their TTL.
 */
export async function revalidateWeb(
  tags: Iterable<string | null | undefined>,
  timeoutMs = REVALIDATE_TIMEOUT_MS,
): Promise<void> {
  const base = process.env.WEB_INTERNAL_URL;
  const secret = process.env.REVALIDATE_SECRET;
  const unique = [...new Set([...tags].filter((t): t is string => !!t))];
  if (!base || !secret || unique.length === 0) return;
  try {
    const res = await fetch(`${base.replace(/\/+$/, "")}/api/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-revalidate-secret": secret },
      body: JSON.stringify({ tags: unique }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) console.warn(`[revalidate] web answered ${res.status} for ${unique.join(", ")}`);
  } catch (e) {
    console.warn(`[revalidate] failed for ${unique.join(", ")}: ${(e as Error).message}`);
  }
}

/**
 * Tags of the pages that show a post: its own page, the feeds, and the pages of its players and festival.
 * Read it before and after an edit (the union also refreshes a player or festival the post was moved off).
 */
export async function postPageTags(db: Prisma.TransactionClient, postId: string): Promise<string[]> {
  const post = await db.post.findUnique({
    where: { id: postId },
    select: {
      slug: true,
      player: { select: { slug: true } },
      players: { select: { player: { select: { slug: true } } } },
      festival: { select: { slug: true } },
    },
  });
  if (!post) return [];
  return [
    TAG.posts,
    TAG.home,
    TAG.post(post.slug),
    ...(post.player ? [TAG.player(post.player.slug)] : []),
    ...post.players.map((p) => TAG.player(p.player.slug)),
    ...(post.festival ? [TAG.festival(post.festival.slug)] : []),
  ];
}

/** Tags of the pages that show a player (profile, players list, home's «player of the month»). */
export const playerPageTags = (...slugs: string[]) => [TAG.players, TAG.home, ...slugs.map(TAG.player)];

/** Tags of the pages that show a festival (its page, the events list, home's «next event» tile). */
export const festivalPageTags = (slug: string) => [TAG.festivals, TAG.home, TAG.festival(slug)];
