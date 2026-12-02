// api/src/lib/mediaUsage.ts
import type { PrismaClient } from "../generated/prisma/client";

/**
 * Library bookkeeping: record which posts use a library asset (by url), so the photo-editor prefers unused images.
 * Idempotent (a post id is added once). Callers in the request path fire-and-forget with a .catch — it never fails them.
 */
export async function markMediaUsed(db: Pick<PrismaClient, "mediaAsset">, postId: string, urls: string[]): Promise<void> {
  if (!urls.length) return;
  const assets = await db.mediaAsset.findMany({ where: { url: { in: urls } }, select: { id: true, usedInPostIds: true } });
  for (const a of assets) {
    if (a.usedInPostIds.includes(postId)) continue;
    await db.mediaAsset.update({ where: { id: a.id }, data: { usedInPostIds: { push: postId } } });
  }
}

/** Fire-and-forget wrapper for route handlers: after a post's mediaUrls were written (publish, edit). */
export function markMediaUsedLater(db: Pick<PrismaClient, "mediaAsset">, postId: string, urls: string[] | undefined): void {
  if (!urls?.length) return;
  markMediaUsed(db, postId, urls).catch((e) => console.warn("[media] usage", e));
}
