-- English version: images with Russian text are hidden on /en (mediaHiddenEn ⊆ mediaUrls); a post that means nothing
-- without them is left out of English lists (hideEn). Decided by the translator (newsroom/guides/photos.md).
ALTER TABLE "Post" ADD COLUMN "mediaHiddenEn" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Post" ADD COLUMN "hideEn" BOOLEAN NOT NULL DEFAULT false;
