-- CreateIndex
CREATE INDEX "Event_festivalId_idx" ON "Event"("festivalId");

-- CreateIndex
CREATE INDEX "PlayerResult_eventId_idx" ON "PlayerResult"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "Stream_channelId_platform_key" ON "Stream"("channelId", "platform");

