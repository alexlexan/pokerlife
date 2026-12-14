-- Achievement notices: the highest tier already announced. Everything earned before this release counts as seen,
-- so the launch doesn't flood anyone with toasts.
ALTER TABLE "UserAchievement" ADD COLUMN "seenTier" INTEGER NOT NULL DEFAULT 0;
UPDATE "UserAchievement" SET "seenTier" = "tier";
