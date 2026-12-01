-- CreateEnum
CREATE TYPE "StreamKind" AS ENUM ('PLAYER', 'TOURNAMENT', 'STREAMER');

-- AlterTable
ALTER TABLE "Stream" ADD COLUMN     "active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "avatarUrl" TEXT,
ADD COLUMN     "festivalId" TEXT,
ADD COLUMN     "handle" TEXT,
ADD COLUMN     "kind" "StreamKind" NOT NULL DEFAULT 'PLAYER',
ADD COLUMN     "lang" TEXT,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "startedAt" TIMESTAMP(3),
ADD COLUMN     "videoId" TEXT;

-- Backfill slugs of existing rows
UPDATE "Stream" SET "slug" = lower("platform"::text) || '-' || lower("channelId") WHERE "slug" IS NULL;
ALTER TABLE "Stream" ALTER COLUMN "slug" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Stream_slug_key" ON "Stream"("slug");

-- CreateIndex
CREATE INDEX "Stream_isLive_viewerCount_idx" ON "Stream"("isLive", "viewerCount" DESC);

-- CreateIndex
CREATE INDEX "Stream_playerId_idx" ON "Stream"("playerId");

-- AddForeignKey
ALTER TABLE "Stream" ADD CONSTRAINT "Stream_festivalId_fkey" FOREIGN KEY ("festivalId") REFERENCES "Festival"("id") ON DELETE SET NULL ON UPDATE CASCADE;
