-- Notifications review: Post.insertedAt (createdAt may be the source date), follower lookups by target
-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "insertedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "Subscription_playerId_idx" ON "Subscription"("playerId");

-- CreateIndex
CREATE INDEX "Subscription_mediaSourceId_idx" ON "Subscription"("mediaSourceId");

-- CreateIndex
CREATE INDEX "Subscription_streamId_idx" ON "Subscription"("streamId");


-- Backfill: every existing post is already notified, the value only has to be sane
UPDATE "Post" SET "insertedAt" = "createdAt";
