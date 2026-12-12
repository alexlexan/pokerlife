-- The nickname becomes a free display name (case kept, spaces allowed); uniqueness moves to a key:
-- lower case, ё → е, without spaces, «_», «-», «.» (api/src/lib/profile/nickname.ts → nicknameKey).

-- DropIndex
DROP INDEX "User_nickname_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN "nicknameKey" TEXT;

-- Backfill (before the unique index)
UPDATE "User"
SET "nicknameKey" = lower(regexp_replace(replace(replace("nickname", 'ё', 'е'), 'Ё', 'Е'), '[[:space:]_.-]', '', 'g'))
WHERE "nickname" IS NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "User_nicknameKey_key" ON "User"("nicknameKey");
