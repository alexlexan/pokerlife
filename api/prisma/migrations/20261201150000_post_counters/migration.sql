-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "commentCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "likeCount" INTEGER NOT NULL DEFAULT 0;

-- Backfill from the existing rows (comments: visible only, as the API counts them)
UPDATE "Post" p SET
  "likeCount" = (SELECT count(*) FROM "Like" l WHERE l."postId" = p.id),
  "commentCount" = (SELECT count(*) FROM "Comment" c WHERE c."postId" = p.id AND c.status = 'VISIBLE');
