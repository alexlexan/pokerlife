-- Feedback: bug reports / data errors / ideas (site dialog) and partner requests (/partners), mirrored to Notion
CREATE TYPE "FeedbackKind" AS ENUM ('BUG', 'DATA', 'IDEA', 'PARTNER');

-- CreateEnum
CREATE TYPE "FeedbackStatus" AS ENUM ('NEW', 'IN_PROGRESS', 'DONE');

-- CreateTable
CREATE TABLE "Feedback" (
    "id" TEXT NOT NULL,
    "kind" "FeedbackKind" NOT NULL,
    "text" TEXT NOT NULL,
    "contact" TEXT,
    "name" TEXT,
    "company" TEXT,
    "interest" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pageUrl" TEXT,
    "userAgent" TEXT,
    "viewport" TEXT,
    "userId" TEXT,
    "screenshotUrl" TEXT,
    "status" "FeedbackStatus" NOT NULL DEFAULT 'NEW',
    "notionPageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Feedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Feedback_createdAt_idx" ON "Feedback"("createdAt");

-- AddForeignKey
ALTER TABLE "Feedback" ADD CONSTRAINT "Feedback_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

