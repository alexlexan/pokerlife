-- One prize total for the whole site (owner, 14.12): live + online. Online = the stored totalOnline or the sum of the
-- player's online results, whichever is larger (the same rule as api/src/lib/playerTotals.ts). Kept by triggers, so
-- every write path (agent upsert, Hendon Mob refresh, results-add, merges, hand edits) keeps it right.
ALTER TABLE "Player" ADD COLUMN "totalEarnings" DOUBLE PRECISION;

CREATE OR REPLACE FUNCTION player_total_earnings(p_id TEXT, p_live DOUBLE PRECISION, p_online DOUBLE PRECISION)
RETURNS DOUBLE PRECISION LANGUAGE sql STABLE AS $$
  SELECT NULLIF(
    COALESCE(p_live, 0) + GREATEST(
      COALESCE(p_online, 0),
      COALESCE((SELECT SUM("prizeUsd") FROM "PlayerResult" r WHERE r."playerId" = p_id AND r."online" = true AND r."prizeUsd" > 0), 0)
    ),
    0)
$$;

-- a player row written: recompute from its own totals
CREATE OR REPLACE FUNCTION player_total_earnings_on_player() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW."totalEarnings" := player_total_earnings(NEW."id", NEW."totalLive", NEW."totalOnline");
  RETURN NEW;
END $$;
CREATE TRIGGER player_total_earnings_player
  BEFORE INSERT OR UPDATE OF "totalLive", "totalOnline", "totalEarnings" ON "Player"
  FOR EACH ROW EXECUTE FUNCTION player_total_earnings_on_player();

-- a result added, changed, moved (merge) or removed: recompute its player(s)
CREATE OR REPLACE FUNCTION player_total_earnings_on_result() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    UPDATE "Player" SET "totalEarnings" = NULL WHERE "id" = OLD."playerId";
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') AND (TG_OP = 'INSERT' OR NEW."playerId" IS DISTINCT FROM OLD."playerId" OR NEW."online" IS DISTINCT FROM OLD."online" OR NEW."prizeUsd" IS DISTINCT FROM OLD."prizeUsd") THEN
    UPDATE "Player" SET "totalEarnings" = NULL WHERE "id" = NEW."playerId";
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER player_total_earnings_result
  AFTER INSERT OR UPDATE OR DELETE ON "PlayerResult"
  FOR EACH ROW EXECUTE FUNCTION player_total_earnings_on_result();

-- backfill (fires the player trigger)
UPDATE "Player" SET "totalEarnings" = NULL;

CREATE INDEX "Player_totalEarnings_idx" ON "Player"("totalEarnings");
