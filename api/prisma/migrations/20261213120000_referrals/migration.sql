-- AlterEnum
ALTER TYPE "PointsReason" ADD VALUE 'REFERRAL';

-- AlterTable
ALTER TABLE "PointsEntry" ADD COLUMN "fromUserId" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "referredAt" TIMESTAMP(3),
ADD COLUMN "referredById" TEXT,
ADD COLUMN "refCode" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_refCode_key" ON "User"("refCode");

-- CreateIndex
CREATE INDEX "User_referredById_idx" ON "User"("referredById");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_referredById_fkey" FOREIGN KEY ("referredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
