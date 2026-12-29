/**
 * Cache tags on server fetches. The API posts them to /api/revalidate after a write (api/src/lib/revalidate.ts uses
 * the same names), so a publish or an edit shows up on the next page load instead of after the fetch's TTL.
 *
 * - lists: `posts` (feeds), `players`, `festivals`, `stories`, `streams`, `learn-videos`; `home` = everything the home page fetches
 * - details: `post:<slug>`, `player:<slug>`, `festival:<slug>`, `stream:<slug>`, `learn-video:<slug>` (raw slug, not URL-encoded)
 */
export const TAG = {
  home: "home",
  posts: "posts",
  players: "players",
  festivals: "festivals",
  stories: "stories",
  streams: "streams",
  learnVideos: "learn-videos",
} as const;

/** `/posts` + `a-b` → `post:a-b` (the detail page's tag). */
export function detailTag(collection: string, slug: string): string {
  return `${collection.replace(/^\//, "").replace(/s$/, "")}:${slug}`;
}
