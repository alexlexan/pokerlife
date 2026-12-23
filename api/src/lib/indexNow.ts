// api/src/lib/indexNow.ts — tells search engines (Bing, Yandex, …) about a published, edited or hidden post at once.
import type { Prisma } from "../generated/prisma/client";
import { absoluteUrl, frontendBase } from "./notify/texts";
import { isThinPost } from "./sitemap";

/** The only site the key belongs to: any other FRONTEND_URL (local, staging) never sends. */
const SITE = "https://poker-loop.com";
/** Public by design: proves ownership by being served at `${SITE}/<key>.txt` (web/public/<key>.txt — change both). */
export const INDEXNOW_KEY = "a4e01e855a2f28781e9ea3e3e89fa6f8";
/** Shared endpoint: it passes the URLs on to every participating engine. */
const ENDPOINT = "https://api.indexnow.org/indexnow";
export const INDEXNOW_TIMEOUT_MS = 5000;

export const indexNowEnabled = (): boolean => process.env.NODE_ENV === "production" && frontendBase() === SITE;

/**
 * The post's URLs that search engines may index, by the sitemap's rules: none for a hidden or thin post, English only
 * when translated. Read it before and after a write and send the union: a page that was just hidden is announced too
 * (engines recrawl it and drop it), a post that was never public is not. Empty, without a query, when sending is off.
 */
export async function postIndexUrls(db: Prisma.TransactionClient, postId: string): Promise<string[]> {
  if (!indexNowEnabled()) return [];
  const post = await db.post.findUnique({
    where: { id: postId },
    select: { slug: true, published: true, origin: true, text: true, textEn: true, mediaUrls: true },
  });
  if (!post?.published || isThinPost(post)) return [];
  const path = `/posts/${post.slug}`;
  return [absoluteUrl(path, "ru"), ...(post.textEn?.trim() ? [absoluteUrl(path, "en")] : [])];
}

/** Fire-and-forget like revalidateWeb: never throws (failures are logged), so it cannot break a publish. */
export async function pingIndexNow(urls: Iterable<string>, timeoutMs = INDEXNOW_TIMEOUT_MS): Promise<void> {
  const urlList = [...new Set(urls)];
  if (!indexNowEnabled() || urlList.length === 0) return;
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ host: new URL(SITE).host, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (res.ok) console.log(`[indexnow] sent ${urlList.join(", ")}`);
    else console.warn(`[indexnow] answered ${res.status} for ${urlList.join(", ")}`);
  } catch (e) {
    console.warn(`[indexnow] failed for ${urlList.join(", ")}: ${(e as Error).message}`);
  }
}
