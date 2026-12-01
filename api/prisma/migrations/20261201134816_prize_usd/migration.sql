-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "prizePoolUsd" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "PlayerResult" ADD COLUMN     "prizeUsd" DOUBLE PRECISION;

-- Backfill: USD / legacy (null currency) rows are copied as is; other currencies are filled by a one-off script using lib/fx.ts
UPDATE "PlayerResult" SET "prizeUsd" = "prize" WHERE "prize" IS NOT NULL AND ("currency" IS NULL OR upper(trim("currency")) = 'USD');
UPDATE "Event" SET "prizePoolUsd" = "prizePool" WHERE "prizePool" IS NOT NULL AND ("currency" IS NULL OR upper(trim("currency")) = 'USD');
