-- CreateEnum
CREATE TYPE "ChannelPostState" AS ENUM ('SENDING', 'RETRY', 'SENT', 'FAILED', 'DELETED');

-- CreateTable
CREATE TABLE "ChannelPost" (
    "id" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "lang" TEXT NOT NULL,
    "chat" TEXT NOT NULL,
    "messageId" INTEGER,
    "state" "ChannelPostState" NOT NULL DEFAULT 'SENDING',
    "attempts" INTEGER NOT NULL DEFAULT 1,
    "nextAttemptAt" TIMESTAMPTZ(3),
    "hash" TEXT,
    "postUpdatedAt" TIMESTAMPTZ(3),
    "sentAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChannelPost_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ChannelPost_lang_state_sentAt_idx" ON "ChannelPost"("lang", "state", "sentAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChannelPost_postId_lang_key" ON "ChannelPost"("postId", "lang");

