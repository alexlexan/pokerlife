-- AlterTable
ALTER TABLE "Stream" ADD COLUMN "lastLiveAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Subscription" ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN "notify" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "streamId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Subscription_userId_streamId_key" ON "Subscription"("userId", "streamId");

-- AddForeignKey
ALTER TABLE "Subscription" ADD CONSTRAINT "Subscription_streamId_fkey" FOREIGN KEY ("streamId") REFERENCES "Stream"("id") ON DELETE CASCADE ON UPDATE CASCADE;
