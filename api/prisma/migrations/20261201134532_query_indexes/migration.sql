-- DropIndex
DROP INDEX "Event_festivalId_idx";

-- DropIndex
DROP INDEX "PlayerResult_eventId_idx";

-- DropIndex
DROP INDEX "PlayerResult_playerId_idx";

-- CreateIndex
CREATE INDEX "Event_festivalId_startDate_idx" ON "Event"("festivalId", "startDate");

-- CreateIndex
CREATE INDEX "PlayerResult_playerId_date_idx" ON "PlayerResult"("playerId", "date" DESC);

-- CreateIndex
CREATE INDEX "PlayerResult_date_idx" ON "PlayerResult"("date");

-- CreateIndex
CREATE INDEX "PlayerResult_eventId_position_idx" ON "PlayerResult"("eventId", "position");

-- CreateIndex
CREATE INDEX "Post_published_createdAt_id_idx" ON "Post"("published", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "Post_published_category_createdAt_id_idx" ON "Post"("published", "category", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE INDEX "Post_playerId_published_createdAt_idx" ON "Post"("playerId", "published", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Post_festivalId_published_createdAt_idx" ON "Post"("festivalId", "published", "createdAt" DESC);
