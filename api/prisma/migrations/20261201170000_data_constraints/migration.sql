-- Review fixes D3: data constraints.

-- DropForeignKey
ALTER TABLE "Event" DROP CONSTRAINT "Event_festivalId_fkey";

-- DropIndex: covered by the unique indexes ("Like_postId_userId_key", "Subscription_userId_*_key")
DROP INDEX "Like_postId_idx";
DROP INDEX "Subscription_userId_idx";

-- DropIndex: replaced by the unique index below
DROP INDEX "Player_tgChannel_idx";

-- Wall-clock-free instants: timestamp (stored as UTC by Prisma) → timestamptz, interpreting old values as UTC
ALTER TABLE "Event"
  ALTER COLUMN "startDate" SET DATA TYPE TIMESTAMPTZ(3) USING "startDate" AT TIME ZONE 'UTC',
  ALTER COLUMN "endDate" SET DATA TYPE TIMESTAMPTZ(3) USING "endDate" AT TIME ZONE 'UTC';

ALTER TABLE "Festival"
  ALTER COLUMN "startDate" SET DATA TYPE TIMESTAMPTZ(3) USING "startDate" AT TIME ZONE 'UTC',
  ALTER COLUMN "endDate" SET DATA TYPE TIMESTAMPTZ(3) USING "endDate" AT TIME ZONE 'UTC';

ALTER TABLE "Post" ALTER COLUMN "createdAt" SET DATA TYPE TIMESTAMPTZ(3) USING "createdAt" AT TIME ZONE 'UTC';

ALTER TABLE "Stream" ALTER COLUMN "startedAt" SET DATA TYPE TIMESTAMPTZ(3) USING "startedAt" AT TIME ZONE 'UTC';

-- Player.tgChannel: normalize (trim, no leading "@", lowercase, empty → NULL) before it becomes unique
UPDATE "Player"
SET "tgChannel" = NULLIF(lower(btrim(regexp_replace(btrim("tgChannel"), '^@+', ''))), '')
WHERE "tgChannel" IS NOT NULL;

-- Fail loudly (with the names) if two players share a channel: merge them first (`players merge`)
DO $$
DECLARE dups text;
BEGIN
  SELECT string_agg("tgChannel" || ' (' || n || ')', ', ') INTO dups
  FROM (SELECT "tgChannel", count(*) AS n FROM "Player" WHERE "tgChannel" IS NOT NULL GROUP BY 1 HAVING count(*) > 1) d;
  IF dups IS NOT NULL THEN
    RAISE EXCEPTION 'Duplicate Player.tgChannel after normalization: %', dups;
  END IF;
END $$;

-- CreateIndex
CREATE UNIQUE INDEX "Player_tgChannel_key" ON "Player"("tgChannel");

-- AddForeignKey: deleting a festival that still has events must be explicit
ALTER TABLE "Event" ADD CONSTRAINT "Event_festivalId_fkey" FOREIGN KEY ("festivalId") REFERENCES "Festival"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
