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

/**
 * After an edit replaced a post's mediaUrls: the assets still/newly in the post get its id, the ones it dropped lose it.
 */
export async function syncMediaUsage(db: Pick<PrismaClient, "mediaAsset">, postId: string, before: string[], after: string[]): Promise<void> {
  const dropped = before.filter((u) => !after.includes(u));
  if (dropped.length) {
    const assets = await db.mediaAsset.findMany({ where: { url: { in: dropped } }, select: { id: true, usedInPostIds: true } });
    for (const a of assets) {
      if (!a.usedInPostIds.includes(postId)) continue;
      await db.mediaAsset.update({ where: { id: a.id }, data: { usedInPostIds: a.usedInPostIds.filter((id) => id !== postId) } });
    }
  }
  await markMediaUsed(db, postId, after);
}

/** Fire-and-forget wrapper of syncMediaUsage for the edit route. */
export function syncMediaUsageLater(db: Pick<PrismaClient, "mediaAsset">, postId: string, before: string[], after: string[]): void {
  syncMediaUsage(db, postId, before, after).catch((e) => console.warn("[media] usage", e));
}
