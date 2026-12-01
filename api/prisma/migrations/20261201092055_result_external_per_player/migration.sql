-- DropIndex
DROP INDEX "PlayerResult_externalId_key";

-- CreateIndex
CREATE UNIQUE INDEX "PlayerResult_playerId_externalId_key" ON "PlayerResult"("playerId", "externalId");
