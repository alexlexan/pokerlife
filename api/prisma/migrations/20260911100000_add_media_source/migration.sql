-- CreateTable
CREATE TABLE "MediaSource" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tgChannel" TEXT,
    "avatarUrl" TEXT,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaSource_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Post" ADD COLUMN "mediaSourceId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "MediaSource_slug_key" ON "MediaSource"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "MediaSource_tgChannel_key" ON "MediaSource"("tgChannel");

-- CreateIndex
CREATE INDEX "Post_mediaSourceId_idx" ON "Post"("mediaSourceId");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_mediaSourceId_fkey" FOREIGN KEY ("mediaSourceId") REFERENCES "MediaSource"("id") ON DELETE SET NULL ON UPDATE CASCADE;
