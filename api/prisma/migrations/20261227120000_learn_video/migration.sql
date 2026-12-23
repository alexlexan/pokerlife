-- CreateEnum
CREATE TYPE "LearnVideoKind" AS ENUM ('TOURNAMENT', 'DEEP_RUN', 'HAND', 'THEORY');

-- CreateTable
CREATE TABLE "LearnVideo" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "kind" "LearnVideoKind" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "url1080" TEXT,
    "url720" TEXT,
    "posterUrl" TEXT NOT NULL,
    "durationSec" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "chapters" JSONB NOT NULL DEFAULT '[]',
    "links" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "festivalId" TEXT,
    "hidden" BOOLEAN NOT NULL DEFAULT true,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LearnVideo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "_LearnVideoToPlayer" (
    "A" TEXT NOT NULL,
    "B" TEXT NOT NULL,

    CONSTRAINT "_LearnVideoToPlayer_AB_pkey" PRIMARY KEY ("A","B")
);

-- CreateIndex
CREATE INDEX "LearnVideo_lang_hidden_publishedAt_idx" ON "LearnVideo"("lang", "hidden", "publishedAt");

-- CreateIndex
CREATE UNIQUE INDEX "LearnVideo_slug_lang_key" ON "LearnVideo"("slug", "lang");

-- CreateIndex
CREATE INDEX "_LearnVideoToPlayer_B_index" ON "_LearnVideoToPlayer"("B");

-- AddForeignKey
ALTER TABLE "LearnVideo" ADD CONSTRAINT "LearnVideo_festivalId_fkey" FOREIGN KEY ("festivalId") REFERENCES "Festival"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_LearnVideoToPlayer" ADD CONSTRAINT "_LearnVideoToPlayer_A_fkey" FOREIGN KEY ("A") REFERENCES "LearnVideo"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "_LearnVideoToPlayer" ADD CONSTRAINT "_LearnVideoToPlayer_B_fkey" FOREIGN KEY ("B") REFERENCES "Player"("id") ON DELETE CASCADE ON UPDATE CASCADE;

