-- X (Twitter) handles of players and media sources
ALTER TABLE "Player" ADD COLUMN "xHandle" TEXT;
ALTER TABLE "MediaSource" ADD COLUMN "xHandle" TEXT;
CREATE UNIQUE INDEX "Player_xHandle_key" ON "Player"("xHandle");
CREATE UNIQUE INDEX "MediaSource_xHandle_key" ON "MediaSource"("xHandle");
