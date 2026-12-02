-- Media library is unique by url: re-uploading the same image updates its row (tags merge) instead of adding a copy.
-- First collapse existing duplicates into the oldest row (ties broken by id), merging tags and usedInPostIds
-- and filling empty columns from the copies.
UPDATE "MediaAsset" keep SET
  "tags" = ARRAY(SELECT DISTINCT t FROM "MediaAsset" d, unnest(d."tags") t WHERE d."url" = keep."url"),
  "usedInPostIds" = ARRAY(SELECT DISTINCT t FROM "MediaAsset" d, unnest(d."usedInPostIds") t WHERE d."url" = keep."url"),
  "width" = COALESCE(keep."width", (SELECT max(d."width") FROM "MediaAsset" d WHERE d."url" = keep."url")),
  "height" = COALESCE(keep."height", (SELECT max(d."height") FROM "MediaAsset" d WHERE d."url" = keep."url")),
  "playerId" = COALESCE(keep."playerId", (SELECT min(d."playerId") FROM "MediaAsset" d WHERE d."url" = keep."url")),
  "festivalId" = COALESCE(keep."festivalId", (SELECT min(d."festivalId") FROM "MediaAsset" d WHERE d."url" = keep."url"))
WHERE keep."id" IN (
  SELECT DISTINCT ON ("url") "id" FROM "MediaAsset"
  WHERE "url" IN (SELECT "url" FROM "MediaAsset" GROUP BY "url" HAVING count(*) > 1)
  ORDER BY "url", "createdAt", "id"
);
DELETE FROM "MediaAsset" d USING "MediaAsset" keep
WHERE d."url" = keep."url" AND (keep."createdAt", keep."id") < (d."createdAt", d."id");

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_url_key" ON "MediaAsset"("url");
