-- CreateTable
CREATE TABLE "Story" (
    "id" TEXT NOT NULL,
    "tgMessageId" TEXT NOT NULL,
    "tgChannelUsername" TEXT NOT NULL,
    "playerId" TEXT,
    "s3Url" TEXT NOT NULL,
    "duration" INTEGER,
    "date" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Story_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Story_date_idx" ON "Story"("date");

-- CreateIndex
CREATE UNIQUE INDEX "Story_tgChannelUsername_tgMessageId_key" ON "Story"("tgChannelUsername", "tgMessageId");

-- AddForeignKey
ALTER TABLE "Story" ADD CONSTRAINT "Story_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;
