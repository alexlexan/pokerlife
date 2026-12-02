-- Name dictionary: Latin spellings of people our RU texts mention in Cyrillic only (translators, data desk, proofreader)
-- CreateEnum
CREATE TYPE "PersonKind" AS ENUM ('PLAYER', 'COMMENTATOR', 'STREAMER', 'OTHER');

-- CreateEnum
CREATE TYPE "NameConfidence" AS ENUM ('VERIFIED', 'TRANSLITERATED');

-- CreateTable
CREATE TABLE "PersonName" (
    "id" TEXT NOT NULL,
    "ru" TEXT NOT NULL,
    "ruKey" TEXT NOT NULL,
    "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "en" TEXT NOT NULL,
    "kind" "PersonKind" NOT NULL,
    "source" TEXT NOT NULL,
    "confidence" "NameConfidence" NOT NULL,
    "hendonmobId" TEXT,
    "playerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PersonName_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PersonName_ruKey_key" ON "PersonName"("ruKey");

-- CreateIndex
CREATE INDEX "PersonName_confidence_idx" ON "PersonName"("confidence");

-- AddForeignKey
ALTER TABLE "PersonName" ADD CONSTRAINT "PersonName_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;

