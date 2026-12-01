-- CreateEnum
CREATE TYPE "PostOrigin" AS ENUM ('TG', 'WEB', 'DATA');

-- CreateEnum
CREATE TYPE "Region" AS ENUM ('CIS', 'OTHER');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('PHOTO', 'GENERATED');

-- CreateEnum
CREATE TYPE "FestivalTier" AS ENUM ('WHITELIST', 'THRESHOLD', 'CIS');

-- CreateEnum
CREATE TYPE "SourceMode" AS ENUM ('VERBATIM', 'REWRITE');

-- CreateEnum
CREATE TYPE "ResultSource" AS ENUM ('HENDONMOB', 'MANUAL');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "flight" TEXT,
ADD COLUMN     "gameType" TEXT,
ADD COLUMN     "guarantee" DOUBLE PRECISION,
ADD COLUMN     "reEntry" BOOLEAN;

-- AlterTable
ALTER TABLE "Festival" ADD COLUMN     "hendonmobId" TEXT,
ADD COLUMN     "liveCoverage" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "sourceUrl" TEXT,
ADD COLUMN     "tier" "FestivalTier",
ADD COLUMN     "venue" TEXT;

-- AlterTable
ALTER TABLE "MediaSource" ADD COLUMN     "mode" "SourceMode" NOT NULL DEFAULT 'VERBATIM';

-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "gpiRank" INTEGER,
ADD COLUMN     "hmAllTimeRank" INTEGER,
ADD COLUMN     "hmCountryRank" INTEGER,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "lastActiveAt" TIMESTAMP(3),
ADD COLUMN     "region" "Region";

-- AlterTable
ALTER TABLE "PlayerResult" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "source" "ResultSource" NOT NULL DEFAULT 'MANUAL';

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "eventId" TEXT,
ADD COLUMN     "festivalId" TEXT,
ADD COLUMN     "imageCredit" TEXT,
ADD COLUMN     "origin" "PostOrigin" NOT NULL DEFAULT 'TG',
ADD COLUMN     "sourceUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "title" TEXT,
ADD COLUMN     "titleEn" TEXT;

-- CreateTable
CREATE TABLE "PostPlayer" (
    "postId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,

    CONSTRAINT "PostPlayer_pkey" PRIMARY KEY ("postId","playerId")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "credit" TEXT,
    "kind" "MediaKind" NOT NULL DEFAULT 'PHOTO',
    "playerId" TEXT,
    "festivalId" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "width" INTEGER,
    "height" INTEGER,
    "usedInPostIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PostPlayer_playerId_idx" ON "PostPlayer"("playerId");

-- CreateIndex
CREATE INDEX "MediaAsset_playerId_idx" ON "MediaAsset"("playerId");

-- CreateIndex
CREATE INDEX "MediaAsset_festivalId_idx" ON "MediaAsset"("festivalId");

-- CreateIndex
CREATE UNIQUE INDEX "Event_externalId_key" ON "Event"("externalId");

-- CreateIndex
CREATE UNIQUE INDEX "Festival_hendonmobId_key" ON "Festival"("hendonmobId");

-- CreateIndex
CREATE UNIQUE INDEX "PlayerResult_externalId_key" ON "PlayerResult"("externalId");

-- CreateIndex
CREATE INDEX "Post_notionPageId_idx" ON "Post"("notionPageId");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_festivalId_fkey" FOREIGN KEY ("festivalId") REFERENCES "Festival"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostPlayer" ADD CONSTRAINT "PostPlayer_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PostPlayer" ADD CONSTRAINT "PostPlayer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_festivalId_fkey" FOREIGN KEY ("festivalId") REFERENCES "Festival"("id") ON DELETE SET NULL ON UPDATE CASCADE;
