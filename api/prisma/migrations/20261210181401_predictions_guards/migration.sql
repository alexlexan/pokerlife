-- DropForeignKey
ALTER TABLE "Stake" DROP CONSTRAINT "Stake_marketId_fkey";

-- DropForeignKey
ALTER TABLE "Stake" DROP CONSTRAINT "Stake_outcomeId_fkey";

-- DropIndex
DROP INDEX "Stake_marketId_idx";

-- CreateIndex
CREATE INDEX "Stake_marketId_createdAt_idx" ON "Stake"("marketId", "createdAt");

-- AddForeignKey
ALTER TABLE "Stake" ADD CONSTRAINT "Stake_marketId_fkey" FOREIGN KEY ("marketId") REFERENCES "Market"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stake" ADD CONSTRAINT "Stake_outcomeId_fkey" FOREIGN KEY ("outcomeId") REFERENCES "MarketOutcome"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "User" ADD CONSTRAINT "User_points_nonneg" CHECK ("points" >= 0);
ALTER TABLE "Stake" ADD CONSTRAINT "Stake_amount_pos" CHECK ("amount" > 0);
ALTER TABLE "MarketOutcome" ADD CONSTRAINT "MarketOutcome_pool_nonneg" CHECK ("pool" >= 0);
