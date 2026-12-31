-- AlterTable
ALTER TABLE "Post" ADD COLUMN "brief" TEXT,
ADD COLUMN "briefEn" TEXT,
ADD COLUMN "priority" INTEGER;

-- CreateEnum
CREATE TYPE "ChannelDigestState" AS ENUM ('SENDING', 'RETRY', 'SENT', 'SKIPPED', 'FAILED', 'DELETED');

-- CreateTable
CREATE TABLE "ChannelDigest" (
    "id" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "slot" TEXT NOT NULL,
    "chat" TEXT NOT NULL,
    "messageId" INTEGER,
    "state" "ChannelDigestState" NOT NULL DEFAULT 'SENDING',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "nextAttemptAt" TIMESTAMPTZ(3),
    "hash" TEXT,
    "stamp" TEXT,
    "sentAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelDigest_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "ChannelPost" ADD COLUMN "digestId" TEXT,
ADD COLUMN "position" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "ChannelDigest_lang_slot_key" ON "ChannelDigest"("lang", "slot");
CREATE INDEX "ChannelDigest_lang_state_sentAt_idx" ON "ChannelDigest"("lang", "state", "sentAt");
CREATE INDEX "ChannelPost_digestId_idx" ON "ChannelPost"("digestId");

-- AddForeignKey
ALTER TABLE "ChannelPost" ADD CONSTRAINT "ChannelPost_digestId_fkey" FOREIGN KEY ("digestId") REFERENCES "ChannelDigest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Telegram refused these single posts and they were never sent: they go into the first digest
DELETE FROM "ChannelPost" WHERE "state" = 'RETRY';
