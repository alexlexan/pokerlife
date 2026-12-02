// api/scripts/backfill-media-usage.ts — one-off: record in the media library which existing posts use each asset
// (MediaAsset.usedInPostIds). Idempotent. Run: cd api && npx ts-node --transpile-only scripts/backfill-media-usage.ts
import "dotenv/config";
import { prisma, pool } from "../src/lib/prisma";
import { markMediaUsed } from "../src/lib/mediaUsage";

async function main() {
  const before = await prisma.mediaAsset.count({ where: { NOT: { usedInPostIds: { isEmpty: true } } } });
  const posts = await prisma.post.findMany({ where: { NOT: { mediaUrls: { isEmpty: true } } }, select: { id: true, mediaUrls: true } });
  for (const p of posts) await markMediaUsed(prisma, p.id, p.mediaUrls);
  const after = await prisma.mediaAsset.count({ where: { NOT: { usedInPostIds: { isEmpty: true } } } });
  const total = await prisma.mediaAsset.count();
  console.log(`posts with images: ${posts.length}; library assets used by a post: ${before} → ${after} of ${total}`);
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(async () => { await prisma.$disconnect(); await pool.end(); });
