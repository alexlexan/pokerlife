-- AlterTable
ALTER TABLE "UserAchievement" ADD COLUMN     "markCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "markDay" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "takenAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "UserQuestRef" (
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserQuestRef_pkey" PRIMARY KEY ("userId","key","ref")
);

-- AddForeignKey
ALTER TABLE "UserQuestRef" ADD CONSTRAINT "UserQuestRef_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
